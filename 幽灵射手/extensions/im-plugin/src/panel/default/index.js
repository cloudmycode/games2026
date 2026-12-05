'use strict';
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.methods = exports.close = exports.beforeClose = exports.ready = exports.$ = exports.style = exports.template = void 0;
const path_1 = __importDefault(require("path"));
const fs_1 = __importDefault(require("fs"));
const electron_1 = require("electron");
const download_1 = __importDefault(require("download"));
const file_url_1 = __importDefault(require("file-url"));
const compare_versions_1 = __importDefault(require("compare-versions"));
const translate_1 = require("../../common-lib/translate");
const dialog_1 = require("../../common-lib/dialog");
const namespace_1 = require("../../constant/namespace");
const os_1 = __importDefault(require("os"));
const pluginVersion = electron_1.ipcRenderer.sendSync(`${namespace_1.ns}:get-version`);
var utc = require('dayjs/plugin/utc');
var timezone = require('dayjs/plugin/timezone');
var dayjs = require('dayjs');
dayjs.extend(utc);
dayjs.extend(timezone);
module.paths.push(path_1.default.join(Editor.App.path, './node_modules'));
const element = require('@editor/panel/lib/element');
const windowsPkg = require('@base/electron-windows/package.json');
const ipcFlag = `${windowsPkg.name}@${windowsPkg.version}`;
let forceClose = false;
let tplFile = path_1.default.join(__dirname, './index.html');
if (compare_versions_1.default(Editor.App.version, '3.8.5') >= 0) {
    tplFile = path_1.default.join(__dirname, './index-3.8.5.html');
}
const template = fs_1.default.readFileSync(tplFile, 'utf8');
exports.template = template;
const style = fs_1.default.readFileSync(path_1.default.join(__dirname, './style.css'), 'utf8');
exports.style = style;
const selector = {
    webview: '#webview',
    loadingPage: '#loading-page',
    updateBtn: '#btn-4'
};
exports.$ = selector;
let action = 'refresh';
async function controlUpdateBtn(that) {
    const flag = await Editor.Message.request('im-plugin', 'silent-check');
    if (flag) {
        that.$.updateBtn.style.display = 'block';
        that.$.updateBtn.innerText = translate_1.tr('update-btn') || 'update';
        that.$.updateBtn.addEventListener('click', async () => {
            that.$.updateBtn.style.display = 'none';
            Editor.Message.send('im-plugin', 'silent-check-and-update');
        });
    }
    else {
        that.$.updateBtn.style.display = 'none';
        that.$.updateBtn.removeEventListener('click', () => { });
    }
}
let that = null;
async function ready() {
    that = this;
    await controlUpdateBtn(that);
    forceClose = false;
    Editor.Panel.kitControl;
    Editor.Message.addBroadcastListener(`${namespace_1.ns}:force-close-panel`, forceClosePanel);
    if (!(await Editor.User.isLoggedIn())) {
        await dialog_1.info(translate_1.tr('info-non-logged-in'), {
            title: translate_1.tr('info-title'),
            buttons: [translate_1.tr('ok')],
            default: 0,
        });
        Editor.Message.broadcast(`${namespace_1.ns}:force-close-panel`);
        return;
    }
    this.$.webview.addEventListener('dom-ready', () => {
        Editor.Message.send(namespace_1.ns, 'dom-ready');
    });
    this.$.webview.setAttribute('webpreferences', 'contextIsolation=false');
    this.$.webview.setAttribute('preload', file_url_1.default(path_1.default.join(__dirname, './host-api.js')));
    this.$.webview.addEventListener('ipc-message', (event) => {
        onIpcMessage(event, this.$.webview, this.$.loadingPage);
    });
    const signInUrl = await Editor.Message.request(namespace_1.ns, 'get-sign-in-url');
    if (!signInUrl) {
        dialog_1.info(translate_1.tr('get-sign-in-url-failed'), {
            title: translate_1.tr('info-title'),
        });
        Editor.Message.broadcast(`${namespace_1.ns}:force-close-panel`);
        return;
    }
    this.$.webview.src = signInUrl;
    if (compare_versions_1.default(Editor.App.version, '3.8.5') < 0) {
        this.$.webview.addEventListener('new-window', async (event) => {
            electron_1.shell.openExternal(await Editor.Message.request(namespace_1.ns, 'get-redirect-url', event.url));
        });
    }
    electron_1.ipcRenderer.on(`${ipcFlag}:close`, () => {
        action = 'close';
    });
    electron_1.ipcRenderer.on(`${namespace_1.ns}:panel-win-state-changed`, (_, eventName) => {
        try {
            this.$.webview.send(`${namespace_1.ns}:panel-win-state-changed`, eventName);
        }
        catch (_) { }
    });
    electron_1.ipcRenderer.send(`${namespace_1.ns}:panel-ready`);
}
exports.ready = ready;
async function beforeClose(options = {}) {
    if (forceClose ||
        options.move ||
        (element.panels && element.panels.length > 1)) {
        return true;
    }
    if (action === 'refresh') {
        return true;
    }
    action = 'refresh';
    try {
        const closingMain = await Editor.Message.request(namespace_1.ns, 'whether-close');
        if (closingMain) {
            return true;
        }
        electron_1.ipcRenderer.send(`${namespace_1.ns}:hide-panel`);
        return false;
    }
    catch (error) {
        return true;
    }
}
exports.beforeClose = beforeClose;
function close() {
    Editor.Message.removeBroadcastListener(`${namespace_1.ns}:force-close-panel`, forceClosePanel);
}
exports.close = close;
function onIpcMessage(event, webview, loadingPage) {
    function handleNewMsg() {
        Editor.Message.send(namespace_1.ns, 'update-toolbar', {
            newMsgCount: event.args[0].newMsgCount,
        });
    }
    function handleIsReady() {
        loadingPage.style.display = 'none';
    }
    async function handleDownload(needDetailResult) {
        const type = event.args[0].type;
        const fileName = event.args[0].fileName;
        let options = null;
        if (type === 'image') {
            options = {
                title: translate_1.tr('save-image'),
                path: fileName,
                filters: [
                    {
                        name: translate_1.tr('image-filter-name'),
                        extensions: ['jpg', 'jpeg', 'png', 'gif'],
                    },
                ],
            };
        }
        else {
            options = {
                title: translate_1.tr('save-file'),
                path: fileName,
                filters: [{ name: translate_1.tr('file-filter-name'), extensions: ['*'] }],
            };
        }
        const result = await dialog_1.save(options);
        if (!result.filePath) {
            if (needDetailResult) {
                webview.send('download-canceled', event.args[0].callId);
            }
            return;
        }
        const url = event.args[0].url;
        const outputDir = path_1.default.dirname(result.filePath);
        const downloadStream = download_1.default(url, outputDir, {
            filename: path_1.default.basename(result.filePath),
        });
        if (needDetailResult) {
            downloadStream.on('downloadProgress', (progress) => {
                webview.send('download-progress', {
                    callId: event.args[0].callId,
                    percent: progress.percent,
                    transferred: progress.transferred,
                    total: progress.total,
                });
            });
            try {
                await downloadStream;
                webview.send('download-succeeded', event.args[0].callId);
            }
            catch (e) {
                webview.send('download-failed', {
                    callId: event.args[0].callId,
                    errorStr: e.toString(),
                });
            }
        }
    }
    async function handleSelectFile() {
        function showOpenDialog() {
            const type = event.args[0].type;
            let options = undefined;
            if (type === 'image') {
                options = {
                    title: translate_1.tr('select-image'),
                    filters: [
                        {
                            name: translate_1.tr('image-filter-name'),
                            extensions: ['jpg', 'jpeg', 'png', 'gif'],
                        },
                    ],
                };
            }
            else {
                options = {
                    title: translate_1.tr('select-file'),
                    filters: [
                        {
                            name: translate_1.tr('file-filter-name'),
                            extensions: ['*'],
                        },
                    ],
                };
            }
            return dialog_1.select(options);
        }
        const result = await showOpenDialog();
        if (result.canceled) {
            webview.send('file-selected', '');
        }
        else {
            webview.send('file-selected', result.filePaths[0]);
        }
    }
    async function handleRequestData() {
        const data = {
            entry: 'plugin',
            languageType: Editor.I18n.getLanguage(),
            osTimeZone: `UTC${-new Date().getTimezoneOffset() >= 0 ? '+' : ''}${-new Date().getTimezoneOffset() / 60} ${dayjs.tz.guess()}`,
            dashBoardVersion: process.env.COCOS_DASHBOARD_VERSION,
            creatorVersion: Editor.App.version,
            pluginVersion: pluginVersion,
            osType: os_1.default.type(),
            osVersion: os_1.default.release()
        };
        webview.send('get-data', Object.assign({}, data));
    }
    switch (event.channel) {
        case 'new-msg':
            handleNewMsg();
            break;
        case 'is-ready':
            handleIsReady();
            break;
        case 'download':
            handleDownload(false);
            break;
        case 'select-file':
            handleSelectFile();
            break;
        case 'download-with-progress':
            handleDownload(true);
            break;
        case 'request-data':
            handleRequestData();
            break;
        default:
            break;
    }
}
function forceClosePanel() {
    forceClose = true;
    Editor.Message.send(namespace_1.ns, 'close-panel');
}
const methods = {
    async check() {
        if (that) {
            await controlUpdateBtn(that);
        }
    },
};
exports.methods = methods;

//# sourceMappingURL=index.js.map
