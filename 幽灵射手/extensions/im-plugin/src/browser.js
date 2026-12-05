'use strict';
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    Object.defineProperty(o, k2, { enumerable: true, get: function() { return m[k]; } });
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || function (mod) {
    if (mod && mod.__esModule) return mod;
    var result = {};
    if (mod != null) for (var k in mod) if (k !== "default" && Object.prototype.hasOwnProperty.call(mod, k)) __createBinding(result, mod, k);
    __setModuleDefault(result, mod);
    return result;
};
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.unload = exports.load = exports.methods = void 0;
const os_1 = __importDefault(require("os"));
const path_1 = __importStar(require("path"));
const compare_versions_1 = __importDefault(require("compare-versions"));
const electron_1 = require("electron");
const service_1 = __importDefault(require("./main-lib/service"));
const namespace_1 = require("./constant/namespace");
const update_toolbar_1 = require("./common-lib/update-toolbar");
const controller_1 = __importDefault(require("./main-lib/controller"));
const fs_1 = require("fs");
const http_utils_1 = require("./main-lib/http-utils");
const inject_1 = require("./common-lib/inject");
const requestProgress = require('request-progress');
const request = require('request');
module.paths.push(path_1.default.join(Editor.App.path, './node_modules'));
const windows = require('@base/electron-windows');
const fse = require('fs-extra');
const publicIpApi = require('public-ip');
const controller = controller_1.default.getInstance();
let panelWin = null;
const reportOptions = {
    url: 'http://k.cocosgame.net:58511',
    method: 'POST',
    json: true,
};
function _ip2int(ip) {
    let num = 0;
    ip = ip.split(".");
    num = Number(ip[0]) * 256 * 256 * 256 + Number(ip[1]) * 256 * 256 + Number(ip[2]) * 256 + Number(ip[3]);
    num = num >>> 0;
    return num;
}
async function commonFields() {
    var _a, _b, _c, _d;
    let publicIp = '';
    let city = '';
    let country = '';
    let province = '';
    let address = '';
    let district = '';
    try {
        publicIp = await publicIpApi.v4();
        if (publicIp) {
            const result = await http_utils_1.postData('https://im.cocos.com/welcome/query', { ip: publicIp });
            if ((result === null || result === void 0 ? void 0 : result.code) == 'success') {
                city = (_a = result === null || result === void 0 ? void 0 : result.data) === null || _a === void 0 ? void 0 : _a.city;
                country = (_b = result === null || result === void 0 ? void 0 : result.data) === null || _b === void 0 ? void 0 : _b.country;
                province = (_c = result === null || result === void 0 ? void 0 : result.data) === null || _c === void 0 ? void 0 : _c.province;
                district = (_d = result === null || result === void 0 ? void 0 : result.data) === null || _d === void 0 ? void 0 : _d.district;
                address = `${country}-${province}-${city}`;
            }
        }
    }
    catch (_e) {
        publicIp = '';
    }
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
        district,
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
async function reportInformation() {
    const timeZone = new Date().getTimezoneOffset() / 60;
    const pluginVersion = getVersion();
    const type = '';
    const entryType = 'plugin';
    const reportType = 'Start';
    const { time, dashBoardVersion, creatorVersion, locate, userData, city, country, district, province, address, nickName, email, cocos_uid, ips, osType, osPlatform, osHostname, osTmpdir, appType, osArch, publicIp, currentPjName, } = await commonFields();
    const body = {
        timeZone,
        time,
        dashBoardVersion,
        creatorVersion,
        pluginVersion,
        district,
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
        appType,
        osArch,
        publicIp,
        city,
        country,
        province,
        address,
        currentPjName,
        entryType,
        reportType
    };
    request(Object.assign({}, reportOptions, { body: body }), () => { });
}
async function updateReportInformation(preVersion, newVersion, updateStatus, error) {
    const reportType = 'Update';
    const { time, dashBoardVersion, creatorVersion, locate, userData, nickName, city, country, province, address, email, appType, cocos_uid, ips, district, osType, osPlatform, osHostname, publicIp, osTmpdir, osArch, currentPjName, } = await commonFields();
    const body = {
        time,
        preVersion,
        newVersion,
        updateStatus,
        dashBoardVersion,
        creatorVersion,
        publicIp,
        district,
        locate,
        city,
        country,
        province,
        address,
        userData,
        nickName,
        email,
        cocos_uid,
        appType,
        ips,
        osType,
        osPlatform,
        osHostname,
        osTmpdir,
        osArch,
        currentPjName,
        reportType,
    };
    if (error) {
        Object.assign(body, { errorName: error.name, errorMessage: error.message });
    }
    request(Object.assign({}, reportOptions, { body: body }), () => {
        return;
    });
}
async function load() {
    electron_1.ipcMain.on(`${namespace_1.ns}:hide-panel`, hidePanel);
    electron_1.ipcMain.on(`${namespace_1.ns}:get-version`, getVersion_);
    controller.init();
    compare_versions_1.default(Editor.App.version, '3.8.2') < 0 && await inject_1.inject();
    isVersionMore331() && silentCheckAndUpdate();
    setTimeout(() => {
        reportInformation();
    }, 1000);
}
exports.load = load;
function unload() {
    electron_1.ipcMain.removeListener(`${namespace_1.ns}:hide-panel`, hidePanel);
    electron_1.ipcMain.removeListener(`${namespace_1.ns}:get-version`, getVersion_);
    controller.uninit();
}
exports.unload = unload;
let savedInfo = null;
const downloadZip = async (url, temp) => {
    await fse.ensureDir(path_1.dirname(temp));
    await new Promise((resolve, reject) => {
        requestProgress(request(url), {
            delay: 300,
        }).on('progreass', function (state) { })
            .on('error', function (error) { reject(error); })
            .on('end', function (a, b) {
            resolve(null);
        }).pipe(fs_1.createWriteStream(temp));
    });
};
const formatVersion = (version) => {
    return version.replace(/\./g, "-");
};
const isVersionMore331 = () => {
    const currentEditorVersion = Editor.App.version;
    if (compare_versions_1.default(currentEditorVersion, '3.3.1') <= 0) {
        console.warn('[Im-plugin] The editor does not support automatic updates of versions below 3.3.1.If im-plugin has new version, you need to download it manually from the store.');
        return false;
    }
    if (compare_versions_1.default(currentEditorVersion, '3.7.0') >= 0) {
        return false;
    }
    return true;
};
const silentCheck = async () => {
    console.log('[Im-plugin] Check im-plugin version.');
    if (!isVersionMore331()) {
        return;
    }
    const service = await service_1.default.getInstance();
    const imSetting = await service.getImSetting();
    if (!imSetting || !imSetting.plugin_version || !imSetting.plugin_url) {
        console.log('[Im-plugin] No online info of im-plugin.');
        return;
    }
    const newVersion = imSetting.plugin_version;
    const flag = await Editor.Profile.getConfig('im-plugin.IgnoreImVersion', formatVersion(newVersion), 'global');
    if (flag === true) {
        console.log(`[Im-plugin] Im-plugin online version has something wrong, don't update.`);
        return;
    }
    const lastErrorTime = await Editor.Profile.getConfig('im-plugin.IgnoreImVersion', 'lastErrorTime', 'global');
    if (new Date().getTime() - lastErrorTime < 10 * 60 * 1000) {
        return;
    }
    const currentDayTime = getCurrentErrorTime();
    const dayTime = await Editor.Profile.getConfig('im-plugin.IgnoreImVersion', currentDayTime, 'global');
    if (parseInt(dayTime) <= 0) {
        console.log(`[Im-plugin] The number of errors reached online on the day, 5 times.`);
        return;
    }
    if (!compare_versions_1.default.validate(newVersion)) {
        console.log(`[Im-plugin] Im-plugin online version is error, ${newVersion}.`);
        return;
    }
    console.log(`[Im-plugin] Im-plugin online version is ${newVersion}.`);
    const curVersion = getVersion();
    console.log(`[Im-plugin] Im-plugin local version is ${curVersion}.`);
    if (compare_versions_1.default(newVersion, curVersion) <= 0) {
        console.log(`[Im-plugin] Im-plugin need not update.`);
        return;
    }
    return { imSetting, newVersion, curVersion };
};
const unZipAndInstall = async (temp, target) => {
    return await new Promise(async (resolve) => {
        await Editor.Message.request('extension', 'import-package', 'global', temp, { forceImport: true }).then(async () => {
            await fse.remove(temp);
            await Editor.Message.request('extension', 'enable', target, true);
            resolve(true);
        }).catch(() => {
            resolve(false);
        });
    });
};
const getCurrentErrorTime = () => {
    const date = new Date();
    const year = date.getFullYear();
    const month = date.getMonth() + 1;
    const dates = date.getDate();
    return `${year}-${month}-${dates}-error`;
};
const silentCheckAndUpdate = async () => {
    const checkRes = await silentCheck();
    if (!checkRes) {
        return;
    }
    const { imSetting, newVersion, curVersion } = checkRes;
    const targetRemovePath = path_1.join(Editor.App.home, 'extension-callback', 'im-plugin.callback');
    await fse.ensureDir(targetRemovePath);
    console.log(`[Im-plugin] Remove your old im-plugin to ${targetRemovePath}`);
    let currentImPlugin = path_1.join(Editor.App.home, 'extensions', 'im-plugin');
    let currentImPluginRes = await Editor.Package.getPackages({ name: 'im-plugin', enable: true });
    if (currentImPluginRes[0]) {
        currentImPlugin = currentImPluginRes[0].path;
    }
    const target = path_1.join(Editor.App.home, 'extensions', 'im-plugin');
    const temp = path_1.join(Editor.App.home, 'download', 'im-plugin' + '.zip');
    try {
        await fse.copy(currentImPlugin, targetRemovePath).then(async () => {
            console.log('[Im-plugin] Remove Succeed.');
            let isDownload = true;
            const tempUrl = await Editor.Profile.getConfig('im-plugin.IgnoreImVersion', 'download-url', 'global');
            if (tempUrl === imSetting.plugin_url) {
                try {
                    await fse.realpath(temp);
                    console.log('[Im-plugin] Im-plugin zip exists.');
                    isDownload = false;
                }
                catch (e) {
                    isDownload = true;
                }
            }
            await Editor.Profile.setConfig('im-plugin.IgnoreImVersion', 'download-url', imSetting.plugin_url, 'global');
            if (isDownload) {
                console.log('[Im-plugin] Download im-plugin zip.');
                await downloadZip(imSetting.plugin_url, temp);
            }
            if (await Editor.Panel.has('default')) {
                console.log('[Im-plugin] You need to update in panel due to you opening it.');
                return;
            }
            const res = await unZipAndInstall(temp, target);
            if (res) {
                updateReportInformation(curVersion, newVersion, true, null);
            }
            else {
                throw new Error('[Im-plugin] Unzip installation failed .');
            }
        });
    }
    catch (e) {
        updateReportInformation(curVersion, newVersion, false, e);
        console.error(`[Im-plugin] Update ${newVersion} failed.`);
        const firstErrorTime = await Editor.Profile.getConfig('im-plugin.IgnoreImVersion', 'firstErrorTime', 'global');
        await Editor.Profile.setConfig('im-plugin.IgnoreImVersion', 'lastErrorTime', new Date().getTime(), 'global');
        if (!firstErrorTime) {
            await Editor.Profile.setConfig('im-plugin.IgnoreImVersion', 'firstErrorTime', new Date().getTime(), 'global');
        }
        const currentDayTime = getCurrentErrorTime();
        const dayTime = await Editor.Profile.getConfig('im-plugin.IgnoreImVersion', currentDayTime, 'global');
        if (!dayTime) {
            await Editor.Profile.setConfig('im-plugin.IgnoreImVersion', currentDayTime, 4, 'global');
        }
        else {
            await Editor.Profile.setConfig('im-plugin.IgnoreImVersion', currentDayTime, dayTime - 1, 'global');
        }
        const sumErrorTime = await Editor.Profile.getConfig('im-plugin.IgnoreImVersion', 'sumErrorTime', 'global');
        if (!sumErrorTime) {
            await Editor.Profile.setConfig('im-plugin.IgnoreImVersion', 'sumErrorTime', 1, 'global');
        }
        else {
            await Editor.Profile.setConfig('im-plugin.IgnoreImVersion', 'sumErrorTime', sumErrorTime + 1, 'global');
        }
        const isThanThreeDay = (new Date().getTime() - firstErrorTime) >= 3 * 24 * 60 * 60 * 10000;
        if (sumErrorTime >= 15 || isThanThreeDay) {
            await Editor.Profile.setConfig('im-plugin.IgnoreImVersion', formatVersion(newVersion), true, 'global');
        }
        console.log('[Im-plugin] Go back to old version.' + curVersion);
        await fse.copy(targetRemovePath, currentImPlugin).then(async () => {
            console.log('[Im-plugin] Go back ok.');
            await Editor.Message.request('extension', 'reload', currentImPlugin).then(() => {
                fse.remove(targetRemovePath);
                fse.remove(temp);
                console.log('[Im-plugin] Remove callback folder.');
            });
        });
    }
};
const methods = {
    showPanel() {
        console.log('[im-plugin] Current version is ' + getVersion());
        if (panelWin) {
            panelWin.show();
            isVersionMore331() && Editor.Message.broadcast('im-plugin:check');
            panelWin = null;
        }
        else {
            Editor.Panel.open(namespace_1.ns);
        }
        controller.onShowPanel();
    },
    silentCheckAndUpdate,
    silentCheck,
    unZipAndInstall,
    closePanel() {
        Editor.Panel.close(namespace_1.ns);
        panelWin = null;
        controller.onClosePanel();
    },
    whetherClose() {
        return windows._waitClosedMain;
    },
    async getSignInUrl() {
        const service = await service_1.default.getInstance();
        return service.getSignInUrl();
    },
    async getRedirectUrl(url) {
        const service = await service_1.default.getInstance();
        return service.getRedirectUrl(url);
    },
    updateToolbarMain(newInfo, force) {
        update_toolbar_1.updateToolbar(newInfo, force);
    },
    saveToolbarInfo(infoToSave) {
        savedInfo = infoToSave;
    },
    getSavedToolbarInfo() {
        return savedInfo;
    },
};
exports.methods = methods;
function hidePanel(event) {
    panelWin = electron_1.BrowserWindow.fromWebContents(event.sender);
    if (!panelWin) {
        console.error('cannot hide panel, panelWin is undefined');
        return;
    }
    panelWin.hide();
    controller.onHidePanel();
}
function getVersion_(event) {
    event.returnValue = getVersion();
}
function getVersion() {
    const packageInfos = Editor.Package.getPackages({ name: namespace_1.ns, enable: true });
    return packageInfos[0].version;
}

//# sourceMappingURL=browser.js.map
