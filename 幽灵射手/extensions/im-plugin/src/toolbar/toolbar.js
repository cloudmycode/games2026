'use strict';
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.close = exports.ready = exports.methods = exports.$ = exports.style = exports.template = void 0;
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const style_generator_1 = require("./style-generator");
const namespace_1 = require("../constant/namespace");
const template = fs_1.default.readFileSync(path_1.default.join(__dirname, './toolbar.html'), 'utf8');
exports.template = template;
const style = style_generator_1.generateStyle();
exports.style = style;
const selector = {
    toolbar: `.${namespace_1.ns}-toolbar`,
    openPanelBtn: `.${namespace_1.ns}-btn`,
    msgCounter: `.${namespace_1.ns}-msg-counter`,
};
exports.$ = selector;
const methods = {
    updateToolbar(newInfo = {}) {
        if (newInfo.showToolbar !== undefined) {
            setElementVisibility(this.$.toolbar, newInfo.showToolbar);
        }
        if (newInfo.buttonTitle !== undefined) {
            this.$.openPanelBtn.setAttribute('title', newInfo.buttonTitle);
        }
        if (newInfo.isVip !== undefined) {
            if (newInfo.isVip) {
                this.$.openPanelBtn.classList.remove(`${namespace_1.ns}-non-vip-btn`);
                this.$.openPanelBtn.classList.add(`${namespace_1.ns}-vip-btn`);
            }
            else {
                this.$.openPanelBtn.classList.remove(`${namespace_1.ns}-vip-btn`);
                this.$.openPanelBtn.classList.add(`${namespace_1.ns}-non-vip-btn`);
            }
        }
        const newMsgCount = newInfo.newMsgCount;
        if (newMsgCount !== undefined) {
            this.$.toolbar.classList.remove(`${namespace_1.ns}-non-vip-btn-single-digit-msgs`);
            this.$.toolbar.classList.remove(`${namespace_1.ns}-non-vip-btn-double-digits-msgs`);
            if (newMsgCount === 0) {
                setElementVisibility(this.$.msgCounter, false);
                this.$.msgCounter.innerText = '0';
            }
            else {
                setElementVisibility(this.$.msgCounter, true);
                this.$.msgCounter.innerText =
                    newMsgCount > 99 ? '99' : newMsgCount.toString();
                if (!newInfo.isVip) {
                    if (newMsgCount >= 10) {
                        this.$.toolbar.classList.add(`${namespace_1.ns}-non-vip-btn-double-digits-msgs`);
                    }
                    else {
                        this.$.toolbar.classList.add(`${namespace_1.ns}-non-vip-btn-single-digit-msgs`);
                    }
                }
            }
        }
        const savedToolBarInfo = {
            showToolbar: getElementVisibility(this.$.toolbar),
            isVip: this.$.openPanelBtn.classList.contains(`${namespace_1.ns}-vip-btn`),
            newMsgCount: parseInt(this.$.msgCounter.innerText) || 0,
        };
        Editor.Message.send(namespace_1.ns, 'save-toolbar-info', savedToolBarInfo);
    },
};
exports.methods = methods;
async function ready() {
    this._onUpdateToolbar = (newInfo) => {
        methods.updateToolbar.call(this, newInfo);
    };
    Editor.Message.addBroadcastListener(`${namespace_1.ns}:update-toolbar`, this._onUpdateToolbar);
    this.$.openPanelBtn.addEventListener('click', onClickShowPanel);
    const savedInfo = await Editor.Message.request(namespace_1.ns, 'get-saved-toolbar-info');
    if (savedInfo) {
        this._onUpdateToolbar(savedInfo);
    }
}
exports.ready = ready;
function close() {
    Editor.Message.removeBroadcastListener(`${namespace_1.ns}:update-toolbar`, this._onUpdateToolbar);
    this.$.openPanelBtn.removeEventListener('click', onClickShowPanel);
}
exports.close = close;
function setElementVisibility(element, visible) {
    if (visible) {
        element.classList.remove(`${namespace_1.ns}-hide`);
    }
    else {
        element.classList.add(`${namespace_1.ns}-hide`);
    }
}
function getElementVisibility(element) {
    return !element.classList.contains(`${namespace_1.ns}-hide`);
}
function onClickShowPanel() {
    Editor.Message.send(namespace_1.ns, 'show-panel');
}

//# sourceMappingURL=toolbar.js.map
