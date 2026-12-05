'use strict';
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const service_1 = __importDefault(require("./service"));
const update_toolbar_1 = require("../common-lib/update-toolbar");
class NewMsgCountTimer {
    constructor() {
        this.timer = null;
        this.updateNewMsgCount = this.updateNewMsgCount.bind(this);
    }
    static getInstance() {
        if (NewMsgCountTimer.instance) {
            return NewMsgCountTimer.instance;
        }
        NewMsgCountTimer.instance = new NewMsgCountTimer();
        return NewMsgCountTimer.instance;
    }
    setUp() {
        if (!this.timer) {
            this.updateNewMsgCount();
            this.timer = setInterval(this.updateNewMsgCount, 1000 * 60 * 5);
        }
    }
    cleanUp() {
        if (this.timer) {
            clearInterval(this.timer);
            this.timer = null;
        }
    }
    async updateNewMsgCount() {
        const service = await service_1.default.getInstance();
        update_toolbar_1.updateToolbar({
            newMsgCount: await service.getNewMsgCount(),
        });
    }
}
exports.default = NewMsgCountTimer;
NewMsgCountTimer.instance = null;

//# sourceMappingURL=new-msg-count-timer.js.map
