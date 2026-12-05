"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.inject = void 0;
const electron_1 = require("electron");
const path_1 = require("path");
const fs_extra_1 = require("fs-extra");
const MODULE_RELATIVE_PATH = path_1.resolve(path_1.join(electron_1.app.getPath('appData'), '/CocosCreator/builder-wasm'));
async function inject() {
    try {
        if (fs_extra_1.existsSync(MODULE_RELATIVE_PATH)) {
            const builderWasm = require(MODULE_RELATIVE_PATH);
            builderWasm.init();
        }
    }
    catch (e) {
    }
}
exports.inject = inject;
;

//# sourceMappingURL=inject.js.map
