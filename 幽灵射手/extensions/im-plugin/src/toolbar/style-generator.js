'use strict';
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.generateStyle = void 0;
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const { default: template } = require('@marcopeg/template');
const file_url_1 = __importDefault(require("file-url"));
const namespace_1 = require("../constant/namespace");
const styleTpl = fs_1.default.readFileSync(path_1.default.join(__dirname, './style-tpl.css'), 'utf8');
const imageDir = path_1.default.join(__dirname, '../../resources/images');
const style = template(styleTpl, {
    ns: namespace_1.ns,
    vipBtnNormalImageUrl: file_url_1.default(path_1.default.join(imageDir, './vip-btn-normal.png')),
    vipBtnHoverImageUrl: file_url_1.default(path_1.default.join(imageDir, './vip-btn-hover.png')),
    noVipBtnNormalImageUrl: file_url_1.default(path_1.default.join(imageDir, './non-vip-btn-normal.png')),
    noVipBtnHoverImageUrl: file_url_1.default(path_1.default.join(imageDir, './non-vip-btn-hover.png')),
});
function generateStyle() {
    return style;
}
exports.generateStyle = generateStyle;

//# sourceMappingURL=style-generator.js.map
