import { StyleProvider } from "@ant-design/cssinjs";
import { enUSIntl, ProConfigProvider, viVNIntl, zhCNIntl } from "@ant-design/pro-provider";
import type { ThemeConfig } from "antd";
import { App, ConfigProvider, Empty, theme } from "antd";
import { LocalEnum, ThemeMode } from "#/enum";
import { baseThemeTokens } from "../tokens/base";
import { darkColorTokens, lightColorTokens, presetsColors } from "../tokens/color";
import type { UILibraryAdapter } from "../type";

import { useSettings } from "@/store/settingStore";
import { removePx } from "@/utils/theme";
import { lightShadowTokens } from "../tokens/shadow";
import { darkShadowTokens } from "../tokens/shadow";
import { typographyTokens } from "../tokens/typography";
import { useLanguage } from "@/store/localeI18nStore";

export const AntdAdapter: UILibraryAdapter = ({ mode, children }) => {
	const language = useLanguage();
	const { themeColorPresets } = useSettings();
	const algorithm = mode === ThemeMode.Light ? theme.defaultAlgorithm : theme.darkAlgorithm;

	const colorTokens = mode === ThemeMode.Light ? lightColorTokens : darkColorTokens;
	const shadowTokens = mode === ThemeMode.Light ? lightShadowTokens : darkShadowTokens;

	const primaryColorToken = presetsColors[themeColorPresets];

	const token: ThemeConfig["token"] = {
		colorPrimary: primaryColorToken.default,
		colorSuccess: colorTokens.palette.success.default,
		colorWarning: colorTokens.palette.warning.default,
		colorError: colorTokens.palette.error.default,
		colorInfo: colorTokens.palette.info.default,

		colorBgLayout: colorTokens.background.default,
		colorBgContainer: colorTokens.background.paper,
		colorBgElevated: colorTokens.background.default,

		wireframe: false,

		borderRadiusSM: removePx(baseThemeTokens.borderRadius.sm),
		borderRadius: removePx(baseThemeTokens.borderRadius.default),
		borderRadiusLG: removePx(baseThemeTokens.borderRadius.lg),
	};

	const components: ThemeConfig["components"] = {
		Breadcrumb: {
			fontSize: removePx(typographyTokens.fontSize.xs),
			separatorMargin: removePx(baseThemeTokens.spacing[1]),
		},
		Menu: {
			fontSize: removePx(typographyTokens.fontSize.sm),
			colorFillAlter: "transparent",
			itemColor: colorTokens.text.secondary,
			motionDurationMid: "0.125s",
			motionDurationSlow: "0.125s",
			darkItemBg: darkColorTokens.background.default,
		},
		Layout: {
			siderBg: darkColorTokens.background.default,
		},
		Card: {
			boxShadow: shadowTokens.card,
		},
	};

	const proIntl =
		language.locale === LocalEnum.vi_VN ? viVNIntl : language.locale === LocalEnum.en_US ? enUSIntl : zhCNIntl;
	const emptyText =
		language.locale === LocalEnum.vi_VN
			? "Không có dữ liệu"
			: language.locale === LocalEnum.en_US
				? "No data"
				: "暂无数据";
	const antdLocale = { ...language.antdLocal, Empty: { description: emptyText } };

	return (
		<ConfigProvider
			locale={antdLocale}
			renderEmpty={() => <Empty description={emptyText} />}
			theme={{ algorithm, token, components }}
			tag={{
				style: {
					borderRadius: removePx(baseThemeTokens.borderRadius.md),
					fontWeight: 700,
					padding: `0 ${baseThemeTokens.spacing[1]}`,
					margin: `0 ${baseThemeTokens.spacing[1]}`,
					fontSize: removePx(typographyTokens.fontSize.xs),
					borderWidth: 0,
				},
			}}
		>
			<StyleProvider hashPriority="high">
				<ProConfigProvider intl={proIntl}>
					{/* ProConfigProvider strips antd locale from context; re-apply it inside */}
					<ConfigProvider locale={antdLocale} renderEmpty={() => <Empty description={emptyText} />}>
						<App>{children}</App>
					</ConfigProvider>
				</ProConfigProvider>
			</StyleProvider>
		</ConfigProvider>
	);
};
