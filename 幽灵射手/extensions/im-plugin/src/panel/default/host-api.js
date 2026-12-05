'use strict';
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const fs_1 = __importDefault(require("fs"));
const fsPromises = fs_1.default.promises;
const path_1 = __importDefault(require("path"));
const namespace_1 = require("../../constant/namespace");
const electron_1 = require("electron");
const pluginVersion = electron_1.ipcRenderer.sendSync(`${namespace_1.ns}:get-version`);
const globalAny = global;
let panelWinStateChangedListener = null;
electron_1.ipcRenderer.on(`${namespace_1.ns}:panel-win-state-changed`, (_, eventName) => {
    panelWinStateChangedListener && panelWinStateChangedListener(eventName);
});
function uuid() {
    let d = Date.now();
    if (typeof performance !== 'undefined' &&
        typeof performance.now === 'function')
        d += performance.now();
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
        var r = (d + Math.random() * 16) % 16 | 0;
        d = Math.floor(d / 16);
        return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
    });
}
globalAny.hostAPI = {
    imPluginVersion: pluginVersion,
    async getData() {
        return new Promise((resolve) => {
            function resolveData(_, param) {
                resolve(param);
            }
            electron_1.ipcRenderer.once('get-data', resolveData);
            electron_1.ipcRenderer.sendToHost('request-data');
        });
    },
    sendToHost: (channel, param) => {
        function handleNewMsg() {
            electron_1.ipcRenderer.sendToHost('new-msg', {
                newMsgCount: param,
            });
        }
        function handleDownload() {
            electron_1.ipcRenderer.sendToHost('download', {
                url: param.url,
                type: param.type,
                fileName: param.fileName,
            });
        }
        if (channel === 'new-msg') {
            handleNewMsg();
        }
        else if (channel === 'download') {
            handleDownload();
        }
    },
    isReady(isReady) {
        electron_1.ipcRenderer.sendToHost('is-ready', isReady);
    },
    setWindowListener(listener) {
        panelWinStateChangedListener = listener;
    },
    async selectFile(type) {
        return new Promise((resolve, _) => {
            async function openFile(filePath) {
                const fileName = path_1.default.basename(filePath);
                const fileBuffer = await fsPromises.readFile(filePath);
                return new File([fileBuffer], fileName);
            }
            function onFileSelected(_, filePath) {
                if (!filePath) {
                    resolve('');
                    return;
                }
                openFile(filePath).then(resolve);
            }
            electron_1.ipcRenderer.once('file-selected', onFileSelected);
            electron_1.ipcRenderer.sendToHost('select-file', {
                type,
            });
        });
    },
    async downloadWithProgress(params) {
        return new Promise((resolve, _) => {
            const callId = uuid();
            electron_1.ipcRenderer.sendToHost('download-with-progress', {
                url: params.url,
                type: params.type,
                fileName: params.fileName,
                callId,
            });
            function onDownloadProgress(_, progress) {
                if (progress.callId !== callId)
                    return;
                if (progress.percent == 1 && progress.transferred !== progress.total)
                    return;
                if (params.progressCallback) {
                    params.progressCallback({
                        percent: progress.percent,
                        transferred: progress.transferred,
                        total: progress.total,
                    });
                }
            }
            function onDownloadSucceeded(_, resultCallId) {
                if (resultCallId !== callId)
                    return;
                resolveResult({ status: 'succeeded' });
            }
            function onDownloadFailed(_, error) {
                if (error.callId !== callId)
                    return;
                resolveResult({ status: 'failed', errorStr: error.errorStr });
            }
            function onDownloadCanceled(_, resultCallId) {
                if (resultCallId !== callId)
                    return;
                resolveResult({ status: 'canceled' });
            }
            function resolveResult(result) {
                resolve(result);
                electron_1.ipcRenderer.off('download-progress', onDownloadProgress);
                electron_1.ipcRenderer.off('download-succeeded', onDownloadSucceeded);
                electron_1.ipcRenderer.off('download-failed', onDownloadFailed);
                electron_1.ipcRenderer.off('download-canceled', onDownloadCanceled);
            }
            electron_1.ipcRenderer.on('download-progress', onDownloadProgress);
            electron_1.ipcRenderer.on('download-succeeded', onDownloadSucceeded);
            electron_1.ipcRenderer.on('download-failed', onDownloadFailed);
            electron_1.ipcRenderer.on('download-canceled', onDownloadCanceled);
        });
    },
};

//# sourceMappingURL=host-api.js.map
