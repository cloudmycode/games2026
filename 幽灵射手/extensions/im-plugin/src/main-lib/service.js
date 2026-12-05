'use strict';
Object.defineProperty(exports, "__esModule", { value: true });
const http_utils_1 = require("./http-utils");
const apiBaseUrl = 'https://creator-api.cocos.com/api';
class Service {
    constructor() {
        this.sessionId = null;
        this.sessionCode = null;
        this.sessionToken = null;
        this.imSetting = null;
    }
    static async getInstance() {
        if (Service.instance && !(await Service.instance.sessionChanged())) {
            return Service.instance;
        }
        const service = new Service();
        await service.init();
        Service.instance = service;
        return service;
    }
    async sessionChanged() {
        const userData = await this.getUserData();
        return userData.session_id !== this.sessionId;
    }
    async getUserData() {
        let userData = null;
        userData = Editor.User.getData();
        if (!userData.then) {
            userData = Editor.remote.User.getData();
        }
        return userData;
    }
    async init() {
        const userData = await this.getUserData();
        this.sessionId = userData.session_id;
        if (!this.sessionId) {
            console.error('init failedd, cannot get session i');
            return;
        }
        try {
            this.sessionCode = await this.getSessionCode(this.sessionId);
            this.sessionToken = await this.getSessionToken(this.sessionCode);
        }
        catch (e) {
            console.error('get session failed');
            console.error(e);
        }
    }
    async getImSetting() {
        try {
            const result = await this.requestService(`${apiBaseUrl}/service/get_im_setting`, {
                session_token: this.sessionToken,
            });
            this.imSetting = result.data;
            return result.data;
        }
        catch (e) {
            return null;
        }
    }
    cleanImSetting() {
        this.imSetting = null;
    }
    async getButtonTitle() {
        const imSetting = await this.getImSetting();
        if (!imSetting) {
            return '';
        }
        return imSetting.button_title;
    }
    async isVip() {
        const imSetting = await this.getImSetting();
        if (!imSetting) {
            return false;
        }
        return !!imSetting.user_licnese;
    }
    async getNewMsgCount() {
        const imSetting = await this.getImSetting();
        if (!imSetting) {
            return 0;
        }
        try {
            const result = await http_utils_1.postData(imSetting.msg_api_url);
            if (!result.data)
                return 0;
            return result.data;
        }
        catch (_a) {
            return 0;
        }
    }
    async shouldShowEntrance() {
        const imSetting = await this.getImSetting();
        if (!imSetting) {
            return false;
        }
        return !!imSetting.show_entrance;
    }
    async getSignInUrl() {
        const imSetting = await this.getImSetting();
        if (!imSetting) {
            return null;
        }
        return this.getRedirectUrl(imSetting.entry_url);
    }
    getRedirectUrl(redirectUrl) {
        const targetUrl = redirectUrl +
            (redirectUrl.indexOf('?') >= 0 ? '&' : '?') +
            `lang=${Editor.I18n.getLanguage()}`;
        return `${apiBaseUrl}/account/client_signin\
?session_id=${this.sessionId}\
&redirect_url=${encodeURIComponent(targetUrl)}`;
    }
    async getSessionCode(sessionId) {
        return (await this.requestService(`${apiBaseUrl}/session/code`, {
            session_id: sessionId,
        })).data.session_code;
    }
    async getSessionToken(sessionCode) {
        return (await this.requestService(`${apiBaseUrl}/session/token`, {
            session_code: sessionCode,
        })).data.session_token;
    }
    async requestService(url, params) {
        return http_utils_1.postData(url, http_utils_1.encodeParams(params));
    }
}
exports.default = Service;
Service.instance = null;

//# sourceMappingURL=service.js.map
