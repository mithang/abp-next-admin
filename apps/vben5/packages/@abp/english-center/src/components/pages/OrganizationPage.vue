<script setup lang="ts">
import { Card, TabPane, Tabs } from 'ant-design-vue';
import { useEcI18n } from '../../locales';
import EcResourcePage from '../EcResourcePage.vue';
import { col, fld, opts } from './shared';
const { t } = useEcI18n();
</script>
<template>
  <Card :title="t('organization')" :bordered="false">
    <Tabs>
      <TabPane key="branches" tab="Cơ sở (gắn OrganizationUnit)">
        <EcResourcePage resource="branches" title="Cơ sở" permission-feature="Branches"
          :columns="[col('name','Tên cơ sở','Branch name'), col('organizationUnitName','Đơn vị tổ chức','Organization unit'), col('address','Địa chỉ','Address'), col('phoneNumber','Điện thoại','Phone'), col('managerName','Quản lý','Manager'), col('isActive','Hoạt động','Active')]"
          :fields="[fld('organizationUnitId','ID OrganizationUnit','Organization unit ID',{required:true}), fld('name','Tên cơ sở','Branch name'), fld('address','Địa chỉ','Address'), fld('phoneNumber','Điện thoại','Phone'), fld('email','Email','Email'), fld('openTime','Giờ mở cửa','Open time'), fld('closeTime','Giờ đóng cửa','Close time'), fld('managerUserId','ID quản lý','Manager user ID'), fld('vietQrBankCode','Mã ngân hàng VietQR','VietQR bank code'), fld('vietQrAccountNumber','Số tài khoản VietQR','VietQR account'), fld('vietQrAccountName','Tên tài khoản VietQR','VietQR account name'), fld('isActive','Hoạt động','Active',{type:'switch'})]" />
      </TabPane>
      <TabPane key="rooms" tab="Phòng học">
        <EcResourcePage resource="rooms" title="Phòng học" permission-feature="Rooms"
          :columns="[col('name','Tên phòng','Room'), col('branchName','Cơ sở','Branch'), col('capacity','Sức chứa','Capacity'), col('type','Loại','Type',{tag:true}), col('isActive','Hoạt động','Active')]"
          :fields="[fld('name','Tên phòng','Room name',{required:true}), fld('branchId','ID cơ sở','Branch ID'), fld('capacity','Sức chứa','Capacity',{type:'number'}), fld('type','Loại phòng','Type',{type:'select',options:opts(['Classroom','Lab','Online','Exam'])}), fld('equipment','Thiết bị','Equipment',{type:'textarea'}), fld('isActive','Hoạt động','Active',{type:'switch'})]" />
      </TabPane>
      <TabPane key="shifts" tab="Ca học">
        <EcResourcePage resource="shifts" title="Ca học" permission-feature="Shifts"
          :columns="[col('name','Tên ca','Shift'), col('startTime','Bắt đầu','Start'), col('endTime','Kết thúc','End'), col('branchName','Cơ sở','Branch')]"
          :fields="[fld('name','Tên ca','Shift name',{required:true}), fld('branchId','ID cơ sở','Branch ID'), fld('startTime','Giờ bắt đầu','Start time',{placeholder:'18:00'}), fld('endTime','Giờ kết thúc','End time',{placeholder:'19:30'})]" />
      </TabPane>
      <TabPane key="terms" tab="Kỳ / Năm học">
        <EcResourcePage resource="academic-terms" title="Kỳ học" permission-feature="AcademicTerms"
          :columns="[col('name','Tên kỳ','Term'), col('startDate','Từ ngày','From',{date:true}), col('endDate','Đến ngày','To',{date:true}), col('isCurrent','Kỳ hiện tại','Current')]"
          :fields="[fld('name','Tên kỳ','Term name',{required:true}), fld('startDate','Từ ngày','From',{type:'date'}), fld('endDate','Đến ngày','To',{type:'date'}), fld('isCurrent','Kỳ hiện tại','Current',{type:'switch'})]" />
      </TabPane>
    </Tabs>
  </Card>
</template>
