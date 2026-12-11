const fs = require('fs');
const path = require('path');

const { getDefaultConfig } = require('expo/metro-config');
const { withNativewind } = require('nativewind/metro');

const config = withNativewind(getDefaultConfig(__dirname), { inlineRem: 16 });

// nativewind bật globalClassNamePolyfill: babel plugin + metro webResolver
// viết lại cả import nội bộ của react-native-web thành
// react-native-css/components/<Name>, trong khi component css đó lại import
// react-native (= react-native-web index trên web). Vòng circular này làm
// getter (FlatList/View/...) đọc `.default` của module chưa khởi tạo xong
// -> TypeError, màn hình trắng trên web.
// Phá vòng: file gốc nằm trong react-native-web thì resolve về shim cung cấp
// component thật của react-native-web (cả default lẫn named export, xem
// metro/rnw-shims/); shim resolve thẳng file react-native-web, bỏ qua
// webResolver. Code app/thư viện khác vẫn dùng css components.
const upstreamResolveRequest = config.resolver.resolveRequest;
const reactNativeWebRoot = path.dirname(
  require.resolve('react-native-web/package.json'),
);
const shimDir = path.join(__dirname, 'metro', 'rnw-shims');

config.resolver.resolveRequest = (context, moduleName, platform) => {
  const origin = context.originModulePath || '';
  if (
    platform === 'web' &&
    origin.startsWith(shimDir) &&
    moduleName.startsWith('react-native-web/')
  ) {
    const filePath = path.join(
      reactNativeWebRoot,
      moduleName.slice('react-native-web/'.length),
    );
    if (fs.existsSync(filePath)) {
      return { type: 'sourceFile', filePath };
    }
  }
  const cssComponent = moduleName.match(
    /^react-native-css\/components\/([A-Za-z]+)$/,
  );
  if (
    platform === 'web' &&
    cssComponent &&
    origin.includes(`${path.sep}react-native-web${path.sep}`)
  ) {
    const filePath = path.join(shimDir, `${cssComponent[1]}.js`);
    if (fs.existsSync(filePath)) {
      return { type: 'sourceFile', filePath };
    }
  }
  if (upstreamResolveRequest) {
    return upstreamResolveRequest(context, moduleName, platform);
  }
  return context.resolveRequest(context, moduleName, platform);
};

module.exports = config;
