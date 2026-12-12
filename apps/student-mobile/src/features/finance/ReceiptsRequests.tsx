import { useMemo, useState } from 'react';
import { Alert, Pressable, Share, View } from 'react-native';
import { AppText as Text } from '../../components/design/AppText';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  Card,
  Chip,
  EmptyState,
  ErrorState,
  FadeIn,
  GhostButton,
  GradientButton,
  IconBadge,
  QueryState,
  SectionHeader,
  Segmented,
  SkeletonCards,
  textStyles,
} from '../../components/design/ui';
import { Field } from '../../components/design/Field';
import { Mascot } from '../../components/design/Mascot';
import { colors } from '../../components/design/theme';
import {
  formatDate,
  formatMoney,
  idOf,
  pickNum,
  pickStr,
  type AnyRecord,
} from '../../lib/normalize';
import { getWeekSchedule } from '../schedule/api';
import {
  cancelMyStudentRequest,
  createMyStudentRequest,
  getClasses,
  getMyStudentRequests,
  getReceiptDocument,
  getReceipts,
} from './api';
import {
  buildReceiptShareText,
  buildStudentRequestPayload,
  extractClassOptions,
  parseClassList,
  isPortalUnavailable,
  parseReceiptDocument,
  parseReceipts,
  parseStudentRequests,
  paymentMethodKey,
  validateStudentRequest,
  type ReceiptSummary,
  type StudentRequest,
  type StudentRequestFormInput,
  type StudentRequestType,
  type StudentRequestValidationError,
} from './documents';

/**
 * B4 — Biên lai + Yêu cầu của tôi trong màn học phí.
 * Biên lai: GET receipts + GET receipts/{id}/document, chia sẻ/sao chép
 * bằng Share API sẵn có của React Native (không thêm dependency).
 * Yêu cầu: GET/POST student-requests/my; 403/404 (backend chưa mở cổng học
 * viên) → ẩn form, hiện thông điệp liên hệ trung tâm, không vỡ màn hình.
 */

function useMethodLabel() {
  const { t } = useTranslation();
  return (method: string): string => {
    const key = paymentMethodKey(method);
    return key ? t(`documents.${key}`) : method;
  };
}

function DetailRows({ rows }: { rows: [string, string][] }) {
  const visible = rows.filter(([, value]) => value);
  if (visible.length === 0) return null;
  return (
    <View>
      {visible.map(([label, value]) => (
        <View key={label} style={styles.row}>
          <Text style={textStyles.muted}>{label}</Text>
          <Text
            selectable
            style={{ color: colors.text, fontWeight: '800', flex: 1, textAlign: 'right' }}
          >
            {value}
          </Text>
        </View>
      ))}
    </View>
  );
}

function ReceiptDetail({ receipt }: { receipt: ReceiptSummary }) {
  const { t, i18n } = useTranslation();
  const methodLabel = useMethodLabel();
  const detail = useQuery({
    queryKey: ['ec', 'receipt-document', receipt.id],
    queryFn: () => getReceiptDocument(receipt.id),
    enabled: Boolean(receipt.id),
    retry: false,
  });
  const doc = parseReceiptDocument(detail.data, receipt);
  const amountText = doc.amount != null ? formatMoney(doc.amount, i18n.language) : '';
  const issuedText = doc.issuedAt ? formatDate(doc.issuedAt, i18n.language) : '';
  const methodText = doc.method ? methodLabel(doc.method) : '';

  const share = () => {
    const message = buildReceiptShareText(
      doc,
      {
        title: t('documents.receiptsTitle'),
        code: t('documents.receiptDetail'),
        issuedAt: t('documents.issuedAt'),
        student: t('documents.student'),
        parent: t('documents.parent'),
        invoice: t('documents.invoice'),
        paymentCode: t('documents.paymentCode'),
        amount: t('tuition.amount'),
        amountInWords: t('documents.amountInWords'),
        method: t('documents.method'),
        transactionRef: t('documents.transactionRef'),
        center: t('documents.center'),
        branch: t('documents.branch'),
        note: t('documents.note'),
      },
      { amount: amountText, issuedAt: issuedText, method: methodText },
    );
    void Share.share({ message }).catch(() => undefined);
  };

  if (detail.isLoading) return <SkeletonCards count={1} />;

  return (
    <FadeIn>
      <Card accent="rgba(45,212,191,0.5)" style={{ padding: 18 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Mascot size={64} mood="happy" variant="blue" float />
          <View style={{ flex: 1, gap: 3 }}>
            <Text style={textStyles.h2}>{doc.code || t('documents.receiptsTitle')}</Text>
            {amountText ? (
              <Text style={{ color: colors.teal, fontWeight: '900', fontSize: 22 }}>
                {amountText}
              </Text>
            ) : null}
          </View>
        </View>
        {detail.isError ? (
          <Text style={{ color: colors.coral, fontWeight: '700' }}>{t('common.failed')}</Text>
        ) : null}
        <DetailRows
          rows={[
            [t('documents.issuedAt'), issuedText],
            [t('documents.student'), doc.studentName],
            [t('documents.parent'), doc.parentName],
            [t('documents.invoice'), doc.invoiceCode],
            [t('documents.paymentCode'), doc.paymentCode],
            [t('documents.amountInWords'), doc.amountInWords],
            [t('documents.method'), methodText],
            [t('documents.transactionRef'), doc.transactionRef],
            [t('documents.center'), doc.centerName],
            [t('documents.branch'), doc.branchName],
            [t('documents.note'), doc.note],
          ]}
        />
        <GradientButton
          title={t('documents.shareReceipt')}
          icon="send"
          gradient="green"
          onPress={share}
          testID="receipt-share"
        />
      </Card>
    </FadeIn>
  );
}

export function ReceiptsSection() {
  const { t, i18n } = useTranslation();
  const methodLabel = useMethodLabel();
  const [selected, setSelected] = useState<ReceiptSummary | null>(null);
  const receipts = useQuery({
    queryKey: ['ec', 'receipts'],
    queryFn: getReceipts,
    retry: false,
  });
  const items = parseReceipts(receipts.data);
  const unavailable = receipts.isError && isPortalUnavailable(receipts.error);

  return (
    <View style={{ gap: 12 }}>
      <SectionHeader title={t('documents.receiptsTitle')} icon="notebook" />
      <Text style={textStyles.muted}>{t('documents.receiptsSubtitle')}</Text>
      {unavailable ? (
        <EmptyState message={t('documents.receiptsEmpty')} />
      ) : (
        <QueryState
          isLoading={receipts.isLoading}
          isError={receipts.isError}
          error={receipts.error}
          isEmpty={!items.length}
          emptyMessage={t('documents.receiptsEmpty')}
          onRetry={() => void receipts.refetch()}
        >
          <View style={{ gap: 12 }}>
            {items.map((receipt, index) => (
              <FadeIn key={receipt.id || receipt.code || index} delay={index * 45}>
                <Card accent="rgba(45,212,191,0.45)">
                  <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
                    <IconBadge icon="notebook" gradient="green" size={48} />
                    <View style={{ flex: 1, gap: 3 }}>
                      <Text style={textStyles.h3}>{receipt.code || t('documents.receiptsTitle')}</Text>
                      <Text style={textStyles.muted}>
                        {[
                          receipt.issuedAt ? formatDate(receipt.issuedAt, i18n.language) : '',
                          receipt.method ? methodLabel(receipt.method) : '',
                          receipt.invoiceCode,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </Text>
                      {receipt.amount != null ? (
                        <Text style={{ color: colors.teal, fontWeight: '900', fontSize: 18 }}>
                          {formatMoney(receipt.amount, i18n.language)}
                        </Text>
                      ) : null}
                    </View>
                  </View>
                  <GhostButton
                    title={t('documents.viewReceipt')}
                    icon="eye"
                    disabled={!receipt.id}
                    onPress={() => setSelected(receipt)}
                    testID={`receipt-view-${receipt.id}`}
                  />
                </Card>
              </FadeIn>
            ))}
          </View>
        </QueryState>
      )}
      {selected ? <ReceiptDetail key={selected.id} receipt={selected} /> : null}
    </View>
  );
}

const TYPE_LABEL_KEYS: Record<StudentRequestType, string> = {
  Refund: 'documents.typeRefund',
  Reserve: 'documents.typeReserve',
  Transfer: 'documents.typeTransfer',
};

const VALIDATION_KEYS: Record<StudentRequestValidationError, string> = {
  reason: 'documents.validationReason',
  invoice: 'documents.validationInvoice',
  amount: 'documents.validationAmount',
  amountExceeds: 'documents.validationAmountExceeds',
  dates: 'documents.validationDates',
  resumeAfter: 'documents.validationResumeAfter',
  fromClass: 'documents.validationFromClass',
  transferClass: 'documents.validationTransferClass',
  sameClass: 'documents.validationSameClass',
};

function StatusChip({ status }: { status: string }) {
  const { t } = useTranslation();
  if (status === 'Pending') return <Chip label={t('documents.statusPending')} icon="clock" color={colors.amber} filled />;
  if (status === 'Approved') return <Chip label={t('documents.statusApproved')} icon="check" color={colors.green} filled />;
  if (status === 'Rejected') return <Chip label={t('documents.statusRejected')} icon="x" color={colors.coral} filled />;
  if (status === 'Cancelled') return <Chip label={t('documents.statusCancelled')} icon="x" color={colors.muted} />;
  return status ? <Chip label={status} color={colors.primary} /> : null;
}

function StudentRequestCard({
  item,
  onCancel,
  cancelling,
}: {
  item: StudentRequest;
  onCancel: (item: StudentRequest) => void;
  cancelling: boolean;
}) {
  const { t, i18n } = useTranslation();
  const typeLabel = TYPE_LABEL_KEYS[item.type as StudentRequestType]
    ? t(TYPE_LABEL_KEYS[item.type as StudentRequestType])
    : item.type;
  return (
    <Card accent="rgba(139,92,246,0.45)">
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <IconBadge icon="notebook" gradient="violet" size={44} />
        <Text style={[textStyles.h3, { flex: 1 }]}>{typeLabel}</Text>
        <StatusChip status={item.status} />
      </View>
      {item.reason ? <Text style={textStyles.body}>{item.reason}</Text> : null}
      <DetailRows
        rows={[
          [t('documents.invoice'), item.invoiceCode],
          [t('documents.fromClass'), item.fromClassName],
          [t('documents.toClass'), item.toClassName],
          [
            t('documents.requestedAmount'),
            item.requestedAmount != null ? formatMoney(item.requestedAmount, i18n.language) : '',
          ],
          [
            t('documents.approvedAmount'),
            item.approvedAmount != null ? formatMoney(item.approvedAmount, i18n.language) : '',
          ],
          [t('documents.effectiveDate'), item.effectiveDate ? formatDate(item.effectiveDate, i18n.language) : ''],
          [t('documents.resumeDate'), item.resumeDate ? formatDate(item.resumeDate, i18n.language) : ''],
          [t('documents.reviewNote'), item.reviewNote],
          [t('documents.executedAt'), item.executedAt ? formatDate(item.executedAt, i18n.language) : ''],
          [t('documents.executionNote'), item.executionNote],
          [t('documents.createdAt'), item.creationTime ? formatDate(item.creationTime, i18n.language) : ''],
        ]}
      />
      {item.status === 'Pending' && item.id ? (
        <GhostButton
          title={t('documents.cancelRequest')}
          icon="x"
          danger
          loading={cancelling}
          testID="request-cancel"
          onPress={() =>
            Alert.alert(t('documents.cancelRequest'), t('documents.cancelRequestConfirm'), [
              { text: t('common.cancel'), style: 'cancel' },
              {
                text: t('documents.cancelRequest'),
                style: 'destructive',
                onPress: () => onCancel(item),
              },
            ])
          }
        />
      ) : null}
    </Card>
  );
}

function OptionChips({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { id: string; name: string }[];
  value: string;
  onChange: (id: string) => void;
}) {
  return (
    <View style={{ gap: 8 }}>
      <Text style={{ color: colors.muted, fontSize: 13, fontWeight: '800' }}>{label}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {options.map((option) => {
          const active = value === option.id;
          return (
            <Pressable
              key={option.id}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              accessibilityLabel={option.name}
              onPress={() => onChange(active ? '' : option.id)}
              style={{
                minHeight: 44,
                justifyContent: 'center',
                borderRadius: 999,
                borderWidth: 1.5,
                borderColor: active ? colors.primary : colors.border,
                backgroundColor: active ? 'rgba(47,168,255,0.18)' : 'rgba(6,10,24,0.55)',
                paddingHorizontal: 14,
                paddingVertical: 9,
              }}
            >
              <Text style={{ color: active ? colors.primary : colors.text, fontWeight: '800' }}>
                {option.name}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const EMPTY_FORM: StudentRequestFormInput = {
  type: 'Refund',
  reason: '',
  fromClassId: '',
  toClassId: '',
  invoiceId: '',
  requestedAmount: '',
  effectiveDate: '',
  resumeDate: '',
};

export function StudentRequestsSection({ invoices }: { invoices: AnyRecord[] }) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [form, setForm] = useState<StudentRequestFormInput>(EMPTY_FORM);
  const [validation, setValidation] = useState<StudentRequestValidationError[]>([]);
  const [portalUnavailable, setPortalUnavailable] = useState(false);

  const requests = useQuery({
    queryKey: ['ec', 'student-requests-my'],
    queryFn: getMyStudentRequests,
    retry: false,
  });
  const schedule = useQuery({
    queryKey: ['ec', 'schedule-week-classes'],
    queryFn: getWeekSchedule,
    retry: false,
    staleTime: 60_000,
  });
  const classOptions = useMemo(() => extractClassOptions(schedule.data), [schedule.data]);
  // Lớp đích lấy từ GET classes (lớp đang mở), không chỉ lớp đang học trong lịch tuần.
  const classes = useQuery({
    queryKey: ['ec', 'classes-for-transfer'],
    queryFn: getClasses,
    retry: false,
    staleTime: 60_000,
  });
  const toClassOptions = useMemo(() => {
    const all = parseClassList(classes.data);
    return all.length > 0 ? all : classOptions;
  }, [classes.data, classOptions]);
  const invoiceOptions = useMemo(
    () =>
      invoices
        .map((invoice) => ({
          id: idOf(invoice),
          name: pickStr(invoice, ['code', 'invoiceCode', 'invoiceNumber']) || idOf(invoice),
        }))
        .filter((option) => option.id),
    [invoices],
  );

  const create = useMutation({
    mutationFn: (input: StudentRequestFormInput) =>
      createMyStudentRequest(buildStudentRequestPayload(input)),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['ec', 'student-requests-my'] });
      setForm((current) => ({ ...EMPTY_FORM, type: current.type }));
      setValidation([]);
    },
    onError: (error) => {
      if (isPortalUnavailable(error)) setPortalUnavailable(true);
    },
  });

  const cancel = useMutation({
    mutationFn: (item: StudentRequest) => cancelMyStudentRequest(item.id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['ec', 'student-requests-my'] });
    },
  });

  const unavailable =
    portalUnavailable || (requests.isError && isPortalUnavailable(requests.error));
  const items = parseStudentRequests(requests.data);

  const setField = <K extends keyof StudentRequestFormInput>(
    key: K,
    value: StudentRequestFormInput[K],
  ) => setForm((current) => ({ ...current, [key]: value }));

  const submit = () => {
    const selectedInvoice = invoices.find((invoice) => idOf(invoice) === form.invoiceId);
    const paid = selectedInvoice ? pickNum(selectedInvoice, ['paidAmount'], Number.NaN) : Number.NaN;
    const errors = validateStudentRequest(form, {
      hasClassOptions: classOptions.length > 0,
      invoicePaidAmount: Number.isFinite(paid) ? paid : null,
    });
    setValidation(errors);
    if (errors.length === 0) create.mutate(form);
  };

  return (
    <View style={{ gap: 12 }}>
      <SectionHeader title={t('documents.requestsTitle')} icon="message" />
      <Text style={textStyles.muted}>{t('documents.requestsSubtitle')}</Text>

      {unavailable ? (
        <Card accent="rgba(139,92,246,0.5)" style={{ padding: 18 }}>
          <View style={{ flexDirection: 'row', gap: 13, alignItems: 'center' }}>
            <Mascot size={76} mood="think" variant="violet" float />
            <Text style={[textStyles.body, { flex: 1, fontWeight: '700' }]}>
              {t('documents.contactCenterUnavailable')}
            </Text>
          </View>
        </Card>
      ) : (
        <>
          {requests.isLoading ? (
            <SkeletonCards count={1} />
          ) : requests.isError ? (
            <ErrorState onRetry={() => void requests.refetch()} />
          ) : items.length === 0 ? (
            <EmptyState message={t('documents.requestsEmpty')} />
          ) : (
            <View style={{ gap: 12 }}>
              {items.map((item, index) => (
                <FadeIn key={item.id || index} delay={index * 45}>
                  <StudentRequestCard
                    item={item}
                    onCancel={(target) => cancel.mutate(target)}
                    cancelling={cancel.isPending}
                  />
                </FadeIn>
              ))}
              {cancel.isSuccess ? (
                <Text style={{ color: colors.green, fontWeight: '800' }}>
                  {t('documents.cancelSuccess')}
                </Text>
              ) : null}
              {cancel.isError ? (
                <Text style={{ color: colors.coral, fontWeight: '700' }}>
                  {t('documents.cancelError')}
                </Text>
              ) : null}
            </View>
          )}

          <Card style={{ padding: 18 }}>
            <Text style={textStyles.h3}>{t('documents.formTitle')}</Text>
            <Segmented
              options={(['Refund', 'Reserve', 'Transfer'] as StudentRequestType[]).map((type) => ({
                value: type,
                label: t(TYPE_LABEL_KEYS[type]),
              }))}
              value={form.type}
              onChange={(type) => setField('type', type)}
            />

            {form.type === 'Refund' ? (
              <>
                {invoiceOptions.length > 0 ? (
                  <OptionChips
                    label={t('documents.invoiceOptional')}
                    options={invoiceOptions}
                    value={form.invoiceId}
                    onChange={(id) => setField('invoiceId', id)}
                  />
                ) : null}
                <Field
                  label={t('documents.requestedAmount')}
                  value={form.requestedAmount}
                  onChangeText={(value) => setField('requestedAmount', value)}
                  placeholder={t('documents.requestedAmountPlaceholder')}
                  keyboardType="numeric"
                  testID="request-amount"
                />
              </>
            ) : null}

            {form.type !== 'Refund' && classOptions.length > 0 ? (
              <OptionChips
                label={t('documents.fromClass')}
                options={classOptions}
                value={form.fromClassId}
                onChange={(id) => setField('fromClassId', id)}
              />
            ) : null}
            {form.type === 'Transfer' && toClassOptions.length > 0 ? (
              <OptionChips
                label={t('documents.toClass')}
                options={toClassOptions}
                value={form.toClassId}
                onChange={(id) => setField('toClassId', id)}
              />
            ) : null}
            {form.type === 'Transfer' &&
            !schedule.isLoading &&
            !classes.isLoading &&
            (classOptions.length === 0 || toClassOptions.length === 0) ? (
              <Text style={textStyles.muted}>{t('documents.classNote')}</Text>
            ) : null}

            {form.type !== 'Refund' ? (
              <>
                <Field
                  label={t('documents.effectiveDate')}
                  value={form.effectiveDate}
                  onChangeText={(value) => setField('effectiveDate', value.trim())}
                  placeholder={t('documents.datePlaceholder')}
                  keyboardType="numeric"
                  testID="request-effective-date"
                />
                {form.type === 'Reserve' ? (
                  <Field
                    label={t('documents.resumeDate')}
                    value={form.resumeDate}
                    onChangeText={(value) => setField('resumeDate', value.trim())}
                    placeholder={t('documents.datePlaceholder')}
                    keyboardType="numeric"
                    testID="request-resume-date"
                  />
                ) : null}
              </>
            ) : null}

            <Field
              label={t('documents.reason')}
              value={form.reason}
              onChangeText={(value) => setField('reason', value)}
              placeholder={t('documents.reasonPlaceholder')}
              multiline
              testID="request-reason"
            />

            {validation.map((error) => (
              <Text key={error} style={{ color: colors.coral, fontWeight: '700' }}>
                {t(VALIDATION_KEYS[error])}
              </Text>
            ))}
            {create.isError && !isPortalUnavailable(create.error) ? (
              <Text style={{ color: colors.coral, fontWeight: '700' }}>
                {t('documents.submitError')}
              </Text>
            ) : null}
            {create.isSuccess ? (
              <Text style={{ color: colors.green, fontWeight: '800' }}>
                {t('documents.submitSuccess')}
              </Text>
            ) : null}

            <GradientButton
              title={t('documents.submitRequest')}
              icon="send"
              loading={create.isPending}
              onPress={submit}
              testID="request-submit"
            />
          </Card>
        </>
      )}
    </View>
  );
}

const styles = {
  row: {
    flexDirection: 'row' as const,
    justifyContent: 'space-between' as const,
    gap: 14,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSoft,
  },
};
