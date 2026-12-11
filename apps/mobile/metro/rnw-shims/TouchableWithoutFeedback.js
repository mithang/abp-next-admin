// Shim cho metro.config.js: react-native-css babel plugin đổi import nội bộ
// của react-native-web thành named import từ react-native-css/components,
// gây circular trên web. Shim này cung cấp cả default lẫn named export của
// component thật để phá vòng (xem metro.config.js).
const component = require('react-native-web/dist/exports/TouchableWithoutFeedback/index.js').default;

module.exports = { __esModule: true, default: component, TouchableWithoutFeedback: component };
