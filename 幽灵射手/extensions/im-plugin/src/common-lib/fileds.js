"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const os_1 = __importDefault(require("os"));
async function getData() {
    let publicIp = '';
    let city = '';
    let country = '';
    let province = '';
    let address = '';
    const env = process.env;
    const appType = 'secretary';
    const time = new Date().toUTCString();
    const dashBoardVersion = env.dashboard;
    const creatorVersion = await Editor.App.version;
    const locate = await Editor.I18n.getLanguage();
    const userData = await Editor.User.getData();
    const nickName = userData.nickname;
    const email = userData.email;
    const cocos_uid = userData.cocos_uid;
    const ips = await Editor.Network.queryIPList();
    const osType = os_1.default.type();
    const osPlatform = os_1.default.platform();
    const osHostname = os_1.default.hostname();
    const osTmpdir = os_1.default.tmpdir();
    const osArch = os_1.default.arch();
    const currentPjName = Editor.Project.name;
    return {
        appType,
        time,
        dashBoardVersion,
        creatorVersion,
        city,
        country,
        province,
        address,
        locate,
        userData,
        nickName,
        email,
        cocos_uid,
        ips,
        osType,
        osPlatform,
        osHostname,
        osTmpdir,
        publicIp,
        osArch,
        currentPjName,
    };
}

//# sourceMappingURL=fileds.js.map
