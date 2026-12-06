import { SimpleMesh, simpleCars } from './SimpleRacerData';
import { defaultVehiclePaint, Vehicle, vehiclePaints } from './VehicleCatalog';

/** Repoint only the body paint strip, keeping its horizontal shading gradient. */
export function paintedCarBody(vehicle: Vehicle, body: SimpleMesh): SimpleMesh {
    const original = defaultVehiclePaint[vehicle.id];
    if (!vehicle.paint || vehicle.paint === original) return body;
    const from = simpleCars[vehicle.id].paintV, to = vehiclePaints[vehicle.paint].atlasV;
    const uvs = body.uvs.slice();
    for (let i = 0; i < uvs.length; i += 2) {
        if (uvs[i] < .5 && Math.abs(uvs[i + 1] - from) < .012) uvs[i + 1] = to;
    }
    return { ...body, uvs };
}
