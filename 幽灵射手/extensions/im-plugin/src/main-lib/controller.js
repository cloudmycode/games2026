'use strict';
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const path_1 = __importDefault(require("path"));
const electron_1 = require("electron");
const update_toolbar_1 = require("../common-lib/update-toolbar");
const namespace_1 = require("../constant/namespace");
const new_msg_count_timer_1 = __importDefault(require("./new-msg-count-timer"));
const service_1 = __importDefault(require("./service"));
const compare_versions_1 = __importDefault(require("compare-versions"));
const newMsgCountTimer = new_msg_count_timer_1.default.getInstance();
class Controller {
    constructor() {
        this.onUserLogin = this.onUserLogin.bind(this);
        this.onUserLogout = this.onUserLogout.bind(this);
        this.onLanguageChanged = this.onLanguageChanged.bind(this);
        this.onPanelReady = this.onPanelReady.bind(this);
    }
    static getInstance() {
        if (this.instance) {
            return this.instance;
        }
        this.instance = new Controller();
        return this.instance;
    }
    async init() {
        if (compare_versions_1.default(Editor.App.version, '3.8.5') >= 0) {
            electron_1.app.on('web-contents-created', (event, contents) => {
                if (contents.getType() === 'webview') {
                    contents.setWindowOpenHandler(({ url }) => {
                        Editor.Message.request(namespace_1.ns, 'get-redirect-url', url).then(res => {
                            electron_1.shell.openExternal(res);
                        });
                        return { action: 'deny' };
                    });
                }
            });
        }
        Editor.User.on('login', this.onUserLogin);
        Editor.User.on('logout', this.onUserLogout);
        Editor.Message.addBroadcastListener('i18n:change', this.onLanguageChanged);
        electron_1.ipcMain.on(`${namespace_1.ns}:panel-ready`, this.onPanelReady);
        if (await Editor.User.isLoggedIn()) {
            this.dispatchLoggedInState();
        }
        else {
            this.onNotLoggedInState();
            setTimeout(() => {
                this.setMenuVisibility(false);
            }, 500);
        }
    }
    uninit() {
        Editor.User.removeListener('login', this.onUserLogin);
        Editor.User.removeListener('logout', this.onUserLogout);
        Editor.Message.removeBroadcastListener('i18n:change', this.onLanguageChanged);
        electron_1.ipcMain.removeListener(`${namespace_1.ns}:panel-ready`, this.onPanelReady);
    }
    onShowPanel() {
        newMsgCountTimer.cleanUp();
        update_toolbar_1.updateToolbar({
            newMsgCount: 0,
        }, true);
        update_toolbar_1.setPanelBlurred(false);
    }
    onHidePanel() {
        update_toolbar_1.setPanelBlurred(true);
    }
    onClosePanel() {
        update_toolbar_1.setPanelBlurred(true);
    }
    onUserLogin() {
        this.dispatchLoggedInState();
    }
    onUserLogout() {
        this.onNotLoggedInState();
    }
    async onLanguageChanged() {
        if (!(await Editor.User.isLoggedIn())) {
            return;
        }
        this.dispatchLoggedInState();
    }
    async dispatchLoggedInState() {
        const service = await service_1.default.getInstance();
        service.cleanImSetting();
        const shouldShowEntrance = await service.shouldShowEntrance();
        if (shouldShowEntrance) {
            this.onLoggedInShouldShowState();
        }
        else {
            this.onLoggedInShouldNotShowState();
        }
    }
    onNotLoggedInState() {
        Editor.Message.broadcast(`${namespace_1.ns}:force-close-panel`);
        this.setMenuVisibility(false);
        update_toolbar_1.updateToolbar({
            showToolbar: false,
        });
        newMsgCountTimer.cleanUp();
    }
    async onLoggedInShouldShowState() {
        const service = await service_1.default.getInstance();
        const isVip = await service.isVip();
        const buttonTitle = await service.getButtonTitle();
        this.setMenuVisibility(true);
        update_toolbar_1.updateToolbar({
            showToolbar: true,
            isVip,
            buttonTitle: buttonTitle,
        });
        newMsgCountTimer.setUp();
    }
    onLoggedInShouldNotShowState() {
        this.onNotLoggedInState();
    }
    onPanelReady(event) {
        const win = electron_1.BrowserWindow.fromWebContents(event.sender);
        if (!win) {
            console.error('panel window is undefined');
            return;
        }
        function informWindowStateChangedListener(eventName) {
            event.sender.send(`${namespace_1.ns}:panel-win-state-changed`, eventName);
        }
        win.on('blur', informWindowStateChangedListener.bind(null, 'blur'));
        win.on('focus', informWindowStateChangedListener.bind(null, 'focus'));
        win.on('show', informWindowStateChangedListener.bind(null, 'show'));
        win.on('hide', informWindowStateChangedListener.bind(null, 'hide'));
        win.on('minimize', informWindowStateChangedListener.bind(null, 'minimize'));
        win.on('restore', informWindowStateChangedListener.bind(null, 'restore'));
        win.on('blur', () => {
            update_toolbar_1.setPanelBlurred(true);
        });
        win.on('focus', () => {
            update_toolbar_1.updateToolbar({
                newMsgCount: 0,
            }, true);
            update_toolbar_1.setPanelBlurred(false);
        });
    }
    setMenuVisibility(visible) {
        var _a;
        const packageInfos = Editor.Package.getPackages({
            name: namespace_1.ns,
        });
        const packageInfo = packageInfos[packageInfos.length - 1];
        const packageName = packageInfo.name;
        const menuDesc = (_a = packageInfo.info.contributions) === null || _a === void 0 ? void 0 : _a.menu[0];
        if (!menuDesc) {
            return;
        }
        if (visible) {
            Editor.Menu.add(menuDesc.path, Object.assign(Object.assign({}, menuDesc), { icon: path_1.default.join(__dirname, '../../resources/images/icon.png'), click: () => {
                    Editor.Message.send(packageName, typeof menuDesc.message === 'string' ? menuDesc.message : menuDesc.message.name);
                } }));
        }
        else {
            Editor.Menu.remove(menuDesc.path, menuDesc);
        }
        Editor.Menu.apply();
    }
}
exports.default = Controller;
Controller.instance = null;

//# sourceMappingURL=controller.js.map
