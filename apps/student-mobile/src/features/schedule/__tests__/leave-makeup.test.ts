import {
  availableCreditCount,
  buildLeaveRequestPayload,
  isValidDateKey,
  makeupAvailableFromPayload,
  minutesLabel,
  parseLeaveRequests,
  parseMakeupCredits,
  parseMakeupSlots,
  resolveStudentOptions,
  slotIsFull,
  timeRangeLabel,
  upcomingSessionOptions,
  validateLeaveRequest,
} from '../leave-makeup';

describe('parseLeaveRequests (GET parent/leave-requests)', () => {
  it('đọc đầy đủ contract B9 và chuẩn hoá status', () => {
    const [item] = parseLeaveRequests({
      totalCount: 1,
      items: [
        {
          id: 'lr1',
          studentId: 's1',
          studentName: 'Nguyễn Văn An',
          sessionId: 'sess1',
          sessionDate: '2026-12-14T00:00:00Z',
          sessionTopic: 'Unit 5',
          className: 'Kids 1',
          fromDate: '2026-12-14',
          toDate: '2026-12-14',
          reason: 'Con bị sốt',
          status: 'Pending',
          reviewNote: '',
          creationTime: '2026-12-12T02:00:00Z',
        },
      ],
    });
    expect(item).toMatchObject({
      id: 'lr1',
      studentId: 's1',
      sessionId: 'sess1',
      className: 'Kids 1',
      status: 'Pending',
    });
  });

  it('bỏ item thiếu id, status số enum vẫn đọc được, payload rỗng an toàn', () => {
    expect(parseLeaveRequests(undefined)).toEqual([]);
    expect(parseLeaveRequests({ items: [{ status: 'Pending' }] })).toEqual([]);
    expect(parseLeaveRequests({ items: [{ id: 'x', status: 1 }] })[0].status).toBe('Approved');
  });
});

describe('parseMakeupCredits / parseMakeupSlots (B9)', () => {
  it('đọc credit đủ trạng thái và đếm Available', () => {
    const credits = parseMakeupCredits({
      items: [
        {
          id: 'c1',
          studentId: 's1',
          studentName: 'An',
          sourceSessionDate: '2026-12-10',
          sourceClassName: 'Kids 1',
          reason: 'Ốm',
          status: 'Available',
          expiresAt: '2027-01-10',
          usedSessionDate: null,
          usedSessionStartMinutes: null,
          usedSessionEndMinutes: null,
          usedClassName: null,
        },
        {
          id: 'c2',
          status: 'Booked',
          usedSessionDate: '2026-12-16',
          usedSessionStartMinutes: 1080,
          usedSessionEndMinutes: 1170,
          usedClassName: 'Kids 2',
        },
        { id: 'c3', status: 'Expired' },
      ],
    });
    expect(credits).toHaveLength(3);
    expect(credits[0].usedSessionStartMinutes).toBeNull();
    expect(credits[1].usedClassName).toBe('Kids 2');
    expect(availableCreditCount(credits)).toBe(1);
    expect(makeupAvailableFromPayload({ items: credits })).toBe(1);
  });

  it('slot sắp xếp theo ngày/giờ, nhận diện hết chỗ', () => {
    const slots = parseMakeupSlots({
      items: [
        {
          sessionId: 'b',
          classId: 'cl2',
          className: 'Kids 2',
          courseName: 'Kids',
          date: '2026-12-16',
          startMinutes: 1140,
          endMinutes: 1230,
          teacherName: 'Cô Lan',
          roomName: 'P2',
          topic: 'Unit 6',
          remainingSeats: 0,
          maxStudents: 12,
        },
        {
          sessionId: 'a',
          date: '2026-12-15',
          startMinutes: 1080,
          endMinutes: 1170,
          remainingSeats: 3,
          maxStudents: 12,
        },
      ],
    });
    expect(slots.map((slot) => slot.sessionId)).toEqual(['a', 'b']);
    expect(slotIsFull(slots[0])).toBe(false);
    expect(slotIsFull(slots[1])).toBe(true);
  });
});

describe('resolveStudentOptions — nguồn studentId', () => {
  it('học viên: dashboard/student.myStudent', () => {
    expect(resolveStudentOptions({ myStudent: { id: 's1', fullName: 'An' } }, undefined)).toEqual([
      { id: 's1', name: 'An' },
    ]);
  });

  it('phụ huynh: parent/children, bỏ trùng với myStudent', () => {
    const options = resolveStudentOptions(
      { myStudent: { id: 's1', name: 'An' }, children: [{ id: 's9', name: 'Dự phòng' }] },
      {
        items: [
          { id: 's1', firstName: 'An', lastName: 'Nguyễn' },
          { id: 's2', firstName: 'Bình', lastName: 'Trần' },
        ],
      },
    );
    expect(options.map((option) => option.id)).toEqual(['s1', 's2']);
    expect(options[1].name).toBe('Bình Trần');
  });

  it('không có nguồn nào -> rỗng để backend tự scope', () => {
    expect(resolveStudentOptions(undefined, { items: [] })).toEqual([]);
  });
});

describe('upcomingSessionOptions + validate/payload xin nghỉ', () => {
  const now = new Date(2026, 11, 12, 9, 0, 0);

  it('chỉ buổi từ hôm nay, gần nhất trước, bỏ trùng', () => {
    const options = upcomingSessionOptions(
      [
        { id: 'past', date: '2026-12-11', topic: 'Cũ' },
        { id: 'later', date: '2026-12-16', startMinutes: 1080, topic: 'Sau' },
        { id: 'today', date: '2026-12-12', startMinutes: 1140, topic: 'Hôm nay' },
        { id: 'today', date: '2026-12-12', topic: 'Trùng' },
        { date: '2026-12-13', topic: 'Thiếu id' },
      ],
      now,
    );
    expect(options.map((option) => option.id)).toEqual(['today', 'later']);
    expect(options[0].dateKey).toBe('2026-12-12');
  });

  it('validate: thiếu student/lý do ngắn/ngày sai/ngày quá khứ', () => {
    expect(
      validateLeaveRequest(
        {
          studentId: '',
          sessionId: '',
          fromDate: '2026-12-14',
          toDate: '2026-12-14',
          reason: 'ốm',
        },
        now,
      ),
    ).toEqual(['student', 'reason']);
    expect(
      validateLeaveRequest(
        {
          studentId: 's1',
          sessionId: '',
          fromDate: '14/12/2026',
          toDate: '2026-12-14',
          reason: 'Con bị sốt',
        },
        now,
      ),
    ).toEqual(['dates']);
    expect(
      validateLeaveRequest(
        {
          studentId: 's1',
          sessionId: '',
          fromDate: '2026-12-15',
          toDate: '2026-12-14',
          reason: 'Con bị sốt',
        },
        now,
      ),
    ).toEqual(['dates']);
    expect(
      validateLeaveRequest(
        {
          studentId: 's1',
          sessionId: '',
          fromDate: '2026-12-11',
          toDate: '2026-12-11',
          reason: 'Con bị sốt',
        },
        now,
      ),
    ).toEqual(['pastDate']);
    expect(
      validateLeaveRequest(
        {
          studentId: 's1',
          sessionId: 'sess1',
          fromDate: '2026-12-14',
          toDate: '2026-12-14',
          reason: 'Con bị sốt',
        },
        now,
      ),
    ).toEqual([]);
  });

  it('payload trim, bỏ sessionId rỗng', () => {
    expect(
      buildLeaveRequestPayload({
        studentId: ' s1 ',
        sessionId: '',
        fromDate: '2026-12-14',
        toDate: '2026-12-15',
        reason: '  Gia đình có việc  ',
      }),
    ).toEqual({
      studentId: 's1',
      fromDate: '2026-12-14',
      toDate: '2026-12-15',
      reason: 'Gia đình có việc',
    });
    expect(
      buildLeaveRequestPayload({
        studentId: 's1',
        sessionId: 'sess1',
        fromDate: '2026-12-14',
        toDate: '2026-12-14',
        reason: 'Con bị sốt',
      }).sessionId,
    ).toBe('sess1');
  });
});

describe('định dạng giờ/ngày', () => {
  it('minutesLabel/timeRangeLabel/isValidDateKey', () => {
    expect(minutesLabel(1080)).toBe('18:00');
    expect(minutesLabel(545)).toBe('09:05');
    expect(minutesLabel(null)).toBe('');
    expect(timeRangeLabel(1080, 1170)).toBe('18:00–19:30');
    expect(isValidDateKey('2026-02-29')).toBe(false);
    expect(isValidDateKey('2028-02-29')).toBe(true);
  });
});
