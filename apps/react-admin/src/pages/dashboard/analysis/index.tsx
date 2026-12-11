import glass_bag from "@/assets/images/glass/ic_glass_bag.png";
import glass_buy from "@/assets/images/glass/ic_glass_buy.png";
import glass_message from "@/assets/images/glass/ic_glass_message.png";
import glass_users from "@/assets/images/glass/ic_glass_users.png";
import { Iconify } from "@/components/icon";
import ChartBar from "@/pages/components/chart/view/chart-bar";
import ChartMixed from "@/pages/components/chart/view/chart-mixed";
import ChartPie from "@/pages/components/chart/view/chart-pie";
import ChartRadar from "@/pages/components/chart/view/chart-radar";
import { themeVars } from "@/theme/theme.css";
import { Card, Col, Row, Typography } from "antd";
import { useTranslation } from "react-i18next";
import AnalysisCard from "./analysis-card";
import AnalysisNews from "./analysis-news";
import AnalysisOrderTimeline from "./analysis-order-timeline";
import AnalysisTasks from "./analysis-tasks";
import AnalysisTrafficCard from "./analysis-traffic-card";

function Analysis() {
	const { t } = useTranslation();
	return (
		<div className="p-2">
			<Typography.Title level={2}>{t("analysis.welcomeBack")}</Typography.Title>
			<Row gutter={[16, 16]} justify="center">
				<Col lg={6} md={12} span={24}>
					<AnalysisCard
						cover={glass_bag}
						title="714k"
						subtitle={t("analysis.weeklySales")}
						style={{
							color: themeVars.colors.palette.success.dark,
							backgroundColor: `rgba(${themeVars.colors.palette.success.defaultChannel}, .2)`,
						}}
					/>
				</Col>
				<Col lg={6} md={12} span={24}>
					<AnalysisCard
						cover={glass_users}
						title="1.35m"
						subtitle={t("analysis.newUsers")}
						style={{
							color: themeVars.colors.palette.info.dark,
							backgroundColor: `rgba(${themeVars.colors.palette.info.defaultChannel}, .2)`,
						}}
					/>
				</Col>
				<Col lg={6} md={12} span={24}>
					<AnalysisCard
						cover={glass_buy}
						title="1.72m"
						subtitle={t("analysis.newOrders")}
						style={{
							color: themeVars.colors.palette.warning.dark,
							backgroundColor: `rgba(${themeVars.colors.palette.warning.defaultChannel}, .2)`,
						}}
					/>
				</Col>
				<Col lg={6} md={12} span={24}>
					<AnalysisCard
						cover={glass_message}
						title="234"
						subtitle={t("analysis.bugReports")}
						style={{
							color: themeVars.colors.palette.error.dark,
							backgroundColor: `rgba(${themeVars.colors.palette.error.defaultChannel}, .2)`,
						}}
					/>
				</Col>
			</Row>

			<Row gutter={[16, 16]} className="mt-8" justify="center">
				<Col span={24} lg={12} xl={16}>
					<Card title={t("analysis.websiteVisits")}>
						<ChartMixed />
					</Card>
				</Col>
				<Col span={24} lg={12} xl={8}>
					<Card title={t("analysis.currentVisits")}>
						<ChartPie />
					</Card>
				</Col>
			</Row>

			<Row gutter={[16, 16]} className="mt-8" justify="center">
				<Col span={24} lg={12} xl={16}>
					<Card title={t("analysis.conversionRates")}>
						<ChartBar />
					</Card>
				</Col>
				<Col span={24} lg={12} xl={8}>
					<Card title={t("analysis.currentSubject")}>
						<ChartRadar />
					</Card>
				</Col>
			</Row>

			<Row gutter={[16, 16]} className="mt-8">
				<Col span={24} lg={12} xl={16}>
					<Card title={t("analysis.news")}>
						<AnalysisNews />
					</Card>
				</Col>
				<Col span={24} lg={12} xl={8}>
					<Card title={t("analysis.orderTimeline")}>
						<AnalysisOrderTimeline />
					</Card>
				</Col>
			</Row>

			<Row gutter={[16, 16]} className="my-8">
				<Col span={24} lg={12} xl={8}>
					<Card title={t("analysis.trafficBySite")}>
						<Row gutter={[16, 16]}>
							<Col span={12}>
								<AnalysisTrafficCard
									icon={<Iconify icon="bxl:facebook" size={32} color="#1877f2" />}
									title="1.95k"
									subtitle="FaceBook"
								/>
							</Col>

							<Col span={12}>
								<AnalysisTrafficCard
									icon={<Iconify icon="ant-design:google-outlined" size={32} color="#df3e30" />}
									title="9.12k"
									subtitle="Google"
								/>
							</Col>

							<Col span={12}>
								<AnalysisTrafficCard
									icon={<Iconify icon="eva:linkedin-fill" size={32} color="#006097" />}
									title="6.98k"
									subtitle="Linkedin"
								/>
							</Col>

							<Col span={12}>
								<AnalysisTrafficCard
									icon={<Iconify icon="eva:twitter-fill" size={32} color="#1c9cea" />}
									title="8.49k"
									subtitle="Twitter"
								/>
							</Col>
						</Row>
					</Card>
				</Col>

				<Col span={24} lg={12} xl={16}>
					<Card title={t("analysis.tasks")}>
						<AnalysisTasks />
					</Card>
				</Col>
			</Row>
		</div>
	);
}

export default Analysis;
