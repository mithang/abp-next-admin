import type React from "react";
import { useRef, useState } from "react";
import { Button, Tag, Space, Card, Checkbox, type FormInstance, Tooltip } from "antd";
import { EditOutlined, DeleteOutlined } from "@ant-design/icons";
import { useTranslation } from "react-i18next";
import ProTable, { type ProColumns, type ActionType } from "@ant-design/pro-table";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { formatToDateTime } from "@/utils/abp";
import type { AuditLogDto } from "#/management/auditing/audit-logs";
import { deleteApi, getPagedListApi } from "@/api/management/auditing/audit-logs";
import { httpMethodOptions, httpStatusCodeOptions } from "./mapping";
import AuditLogDrawer from "./audit-log-drawer";
import { hasAccessByCodes, withAccessChecker } from "@/utils/abp/access-checker";
import { AuditLogPermissions } from "@/constants/management/auditing/permissions";
import { useAuditLogs } from "@/hooks/abp/auditing/use-audit-logs";
import { antdOrderToAbpOrder } from "@/utils/abp/sort-order";
import { toast } from "sonner";
import DeleteModal from "@/components/abp/common/delete-modal";

const AuditLogTable: React.FC = () => {
	const { t: $t } = useTranslation();
	const actionRef = useRef<ActionType>(undefined);
	const formRef = useRef<FormInstance>(undefined);
	const queryClient = useQueryClient();
	const [drawerVisible, setDrawerVisible] = useState(false);
	const [selectedLog, setSelectedLog] = useState<AuditLogDto | null>(null);
	const [deleteModalVisible, setDeleteModalVisible] = useState(false);
	const { getHttpMethodColor, getHttpStatusCodeColor } = useAuditLogs();

	const openDrawer = (log: AuditLogDto) => {
		setSelectedLog(log);
		setDrawerVisible(true);
	};

	const closeDrawer = () => {
		setDrawerVisible(false);
		setSelectedLog(null);
	};

	const { mutateAsync: deleteAuditLog } = useMutation({
		mutationFn: deleteApi,
		onSuccess: () => {
			toast.success($t("AbpUi.DeletedSuccessfully"));
			queryClient.invalidateQueries({ queryKey: ["auditLogs"] });
		},
	});

	const handleDelete = (log: AuditLogDto) => {
		setSelectedLog(log);
		setDeleteModalVisible(true);
	};

	const confirmDelete = async () => {
		if (selectedLog) {
			await deleteAuditLog(selectedLog.id);
			actionRef.current?.reload();
			setDeleteModalVisible(false);
		}
	};

	const columns: ProColumns<AuditLogDto>[] = [
		{
			title: $t("AbpAuditLogging.RequestUrl"),
			dataIndex: "url",
			sorter: true,
			colSize: 2,
			order: 2,
			width: 500,
			ellipsis: true,
			render: (_, record) => (
				<>
					<Tag
						color={getHttpStatusCodeColor(record.httpStatusCode)}
						style={{ cursor: "pointer" }}
						onClick={() => onFilter("httpStatusCode", record.httpStatusCode)} // Nhấn vào nhãn để kích hoạt bộ lọc
					>
						<Tooltip title={$t("abp.manage.identity.filterHttpStatusCode")}>{record.httpStatusCode}</Tooltip>
					</Tag>
					<Tag
						color={getHttpMethodColor(record.httpMethod)}
						onClick={() => onFilter("httpMethod", record.httpMethod)}
						style={{ cursor: "pointer" }}
					>
						<Tooltip title={$t("abp.manage.identity.filterHttpMethod")}>{record.httpMethod}</Tooltip>
					</Tag>
					<Tooltip title={$t("abp.manage.identity.filterRequestUrl")}>
						<button
							type="button"
							onClick={() => onFilter("url", record.url)}
							style={{
								background: "none",
								border: "none",
								padding: 0,
								color: "blue",
								textDecoration: "underline",
								cursor: "pointer",
							}}
						>
							{record.url}
						</button>
					</Tooltip>
				</>
			),
		},
		{
			title: $t("AbpAuditLogging.UserName"),
			dataIndex: "userName",
			sorter: true,
			width: 120,
		},
		{
			title: $t("AbpAuditLogging.ExecutionTime"),
			dataIndex: "executionTime",
			valueType: "dateRange",
			sorter: true,
			order: 1,
			colSize: 2,
			width: 150,
			render: (_, record) => (record.executionTime ? formatToDateTime(record.executionTime) : record.executionTime),
		},
		{
			title: $t("AbpAuditLogging.HttpStatusCode"),
			dataIndex: "httpStatusCode",
			valueType: "select",
			fieldProps: {
				options: httpStatusCodeOptions,
			},
			hideInTable: true, // Only show in search form
		},
		{
			title: $t("AbpAuditLogging.HttpMethod"),
			dataIndex: "httpMethod",
			valueType: "select",
			fieldProps: {
				options: httpMethodOptions,
			},
			hideInTable: true, // Only show in search form
		},
		{
			title: $t("AbpAuditLogging.ExecutionDuration"),
			dataIndex: "executionDuration",
			sorter: true,
			hideInSearch: true,
			width: 140, // dài nhất
		},
		{
			title: $t("AbpAuditLogging.MinExecutionDuration"),
			dataIndex: "minExecutionDuration",
			valueType: "digit",
			hideInTable: true,
		},
		{
			title: $t("AbpAuditLogging.MaxExecutionDuration"),
			dataIndex: "maxExecutionDuration",
			valueType: "digit",
			hideInTable: true,
		},
		{
			title: $t("AbpAuditLogging.ClientId"),
			dataIndex: "clientId",
			sorter: true,
			width: 150,
		},
		{
			title: $t("AbpAuditLogging.ClientIpAddress"),
			dataIndex: "clientIpAddress",
			sorter: true,
			width: 150,
			render: (_, record) => (
				<>
					{record.extraProperties?.Location && <Tag color="blue">{record.extraProperties.Location}</Tag>}
					<span>{record.clientIpAddress}</span>
				</>
			),
		},
		{
			title: $t("AbpAuditLogging.ApplicationName"),
			dataIndex: "applicationName",
			sorter: true,
			ellipsis: true,
			width: 160,
		},
		{
			title: $t("AbpAuditLogging.CorrelationId"),
			dataIndex: "correlationId",
			sorter: true,
			colSize: 2,
			width: 160,
		},
		{
			title: $t("AbpAuditLogging.TenantName"),
			dataIndex: "tenantName",
			sorter: true,
			width: 100,
			hideInSearch: true,
		},
		{
			title: $t("AbpAuditLogging.BrowserInfo"),
			dataIndex: "browserInfo",
			sorter: true,
			ellipsis: true,
			width: 300,
			hideInSearch: true,
		},
		{
			title: $t("AbpAuditLogging.HasException"),
			dataIndex: "hasException",
			valueType: "checkbox",
			hideInTable: true,
			renderFormItem: (_) => {
				return (
					<Checkbox
						onChange={(e) => {
							const value = e.target.checked; // Lấy trạng thái checked của Checkbox
							onFilter("hasException", value, false);
						}}
					/>
				);
			},
		},
		hasAccessByCodes([AuditLogPermissions.Default, AuditLogPermissions.Delete])
			? {
					title: $t("AbpUi.Actions"),
					key: "actions",
					align: "center",
					fixed: "right",
					hideInSearch: true,
					width: 220,
					render: (_, record) => (
						<div className="flex gap-1">
							{withAccessChecker(
								<Button type="link" icon={<EditOutlined />} onClick={() => openDrawer(record)}>
									{$t("AbpAuditLogging.ShowLogDialog")}
								</Button>,
								[AuditLogPermissions.Default],
							)}
							{withAccessChecker(
								<Button type="link" danger icon={<DeleteOutlined />} onClick={() => handleDelete(record)}>
									{$t("AbpUi.Delete")}
								</Button>,
								[AuditLogPermissions.Delete],
							)}
						</div>
					),
				}
			: {},
	];

	const onFilter = (field: string, value: any, shouldSubmit = true) => {
		// Dùng formRef để cập nhật điều kiện truy vấn
		if (formRef.current) {
			formRef.current.setFieldsValue({
				[field]: value,
			});
		}
		if (shouldSubmit) {
			// Kích hoạt làm mới bảng
			formRef.current?.submit();
		}
	};

	return (
		<>
			<Space direction="vertical" size="large" className="w-full">
				<Card>
					<ProTable<AuditLogDto>
						headerTitle={$t("AbpAuditLogging.AuditLog")}
						actionRef={actionRef}
						formRef={formRef} //search form
						rowKey="id"
						columns={columns}
						request={async (params, sorter) => {
							const { current, pageSize, executionTime, ...filters } = params;
							const [startTime, endTime] = executionTime || [];
							const query = await queryClient.fetchQuery({
								// Không cần đổi dòng, như vậy kết hợp với antd sẽ dễ dùng hơn
								queryKey: ["auditLogs", params, sorter],
								queryFn: () =>
									getPagedListApi({
										maxResultCount: pageSize,
										skipCount: ((current || 1) - 1) * (pageSize || 0),
										sorting: sorter
											? Object.keys(sorter)
													.map((key) => `${key} ${antdOrderToAbpOrder(sorter[key])}`)
													.join(", ")
											: undefined,
										startTime: startTime || undefined,
										endTime: endTime || undefined,
										...filters,
									}),
							});
							return {
								data: query.items,
								total: query.totalCount,
							};
						}}
						pagination={{
							showSizeChanger: true,
						}}
						search={{
							labelWidth: "auto",
							defaultCollapsed: true,
						}}
						scroll={{ x: "max-content" }}
					/>
				</Card>
			</Space>
			{selectedLog && <AuditLogDrawer visible={drawerVisible} onClose={closeDrawer} auditLog={selectedLog} />}
			<DeleteModal
				visible={deleteModalVisible}
				onConfirm={confirmDelete}
				onCancel={() => setDeleteModalVisible(false)}
			/>
		</>
	);
};

export default AuditLogTable;
