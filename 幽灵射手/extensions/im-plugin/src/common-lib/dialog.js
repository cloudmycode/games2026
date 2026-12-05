"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.info = exports.save = exports.select = void 0;
async function select(options, window) {
    const result = await Editor.Dialog.select(options, window);
    if (!result) {
        return { canceled: true, filePaths: [] };
    }
    if (result.length) {
        return { canceled: false, filePaths: result };
    }
    return result;
}
exports.select = select;
async function save(options, window) {
    const result = await Editor.Dialog.save(options, window);
    if (!result) {
        return { canceled: true };
    }
    if (result.canceled === undefined) {
        return { canceled: false, filePath: result };
    }
    return result;
}
exports.save = save;
async function info(message, options, window) {
    const result = await Editor.Dialog.info(message, options, window);
    if (result.response !== undefined) {
        return result.response;
    }
    else {
        return result;
    }
}
exports.info = info;

//# sourceMappingURL=dialog.js.map
