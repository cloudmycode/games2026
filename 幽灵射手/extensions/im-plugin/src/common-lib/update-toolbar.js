'use strict';
Object.defineProperty(exports, "__esModule", { value: true });
exports.updateToolbar = exports.setPanelBlurred = void 0;
const namespace_1 = require("../constant/namespace");
let isPanelBlurred = true;
function setPanelBlurred(blurred) {
    isPanelBlurred = blurred;
}
exports.setPanelBlurred = setPanelBlurred;
function updateToolbar(newInfo, force) {
    if (!isPanelBlurred && !force && newInfo.newMsgCount !== undefined) {
        newInfo.newMsgCount = undefined;
    }
    Editor.Message.broadcast(`${namespace_1.ns}:update-toolbar`, newInfo);
}
exports.updateToolbar = updateToolbar;

//# sourceMappingURL=update-toolbar.js.map
