// Material and section-width choices from the original level paintings.
const themes = ['jungle', 'fossils', 'temple', 'coast', 'frost', 'volcano', 'fossils', 'volcano', 'woodland', 'midnight'];
const groups = [
    ['carved-clay','forest-earth','jade-lip','moss-bank','forest-earth','bronze-clay','dark-earth','copper-lip','copper-lip','jade-lip','rose-stone','moss-bank'],
    ['wind-sand','cut-sand','cut-sand','limestone','fine-sand','dark-sand','dark-sand','wind-sand','limestone','fine-sand','cut-sand','wind-sand'],
    ['moss-stone','moss-stone','moss-stone','jade-setts','moss-stone','dark-stone','dark-stone','fine-stone','moss-stone','fine-stone','jade-setts','jade-setts'],
    ['tidal-sand','tidal-foam','tidal-foam','tidal-sand','tidal-sand','tidal-foam','coral-sand','water-foam','tidal-foam','tidal-sand','tidal-foam','tidal-sand'],
    ['frost-flake','ice-block','frost-flake','clear-ice','clear-ice','snow-foam','ice-light','clear-ice','snow-foam','ice-block','frost-flake','gray-ice'],
    ['ember-stone','ember-block','ember-stone','basalt','basalt','ember-block','basalt','ember-stone','ember-block','basalt','ember-stone','ember-stone'],
    ['limestone','limestone','fine-sand','fine-sand','cut-sand','wind-sand','fine-sand','cut-sand','dark-sand','fine-sand','cut-sand','dark-sand'],
    ['ember-block','ember-stone','basalt','basalt','ember-stone','ember-block','basalt','ember-block','basalt','ember-stone','ember-stone','ember-block'],
    ['red-earth','fine-red','red-earth','red-earth','fine-red','packed-red','red-earth','red-earth','fine-red','packed-red','red-earth','packed-red'],
    ['moon-slate','blue-setts','moon-slate','blue-setts','blue-setts','moon-slate','blue-setts','moon-slate','blue-setts','moon-slate','blue-setts','moon-slate'],
];

// Family, half-width, edge roughness, and floor / wall / highlight pigments.
const materials = {
    'carved-clay': ['clay',15.5,0.9,'62452f','a77248','e3ac79'],
    'rose-stone': ['stone',17,1.4,'6e4d41','ae7765','deb596'],
    'forest-earth': ['earth',15,3.6,'493328','684a2d','96714a'],
    'jade-lip': ['stone',15,1.7,'384433','7d7847','d9c888'],
    'moss-bank': ['earth',15,2.5,'483d2a','82794d','bbaf77'],
    'bronze-clay': ['clay',13,0.9,'735128','ab7834','e3b766'],
    'dark-earth': ['earth',15,3.8,'262720','42392b','74684c'],
    'copper-lip': ['clay',12,1.1,'68462f','9e7543','d0a46b'],
    'wind-sand': ['sand',19,2.4,'956648','b9895d','dfb287'],
    'cut-sand': ['sand',17,1.7,'8d5e3a','b88755','e3b478'],
    'limestone': ['stone',14,2.1,'8a6045','bf9063','edc399'],
    'fine-sand': ['sand',13,1.7,'805337','af754d','dcb184'],
    'dark-sand': ['sand',14,2.6,'68432c','926345','c68f65'],
    'moss-stone': ['stone',16,1.9,'253a33','506650','8e9c72'],
    'jade-setts': ['block',15,1.6,'284f44','4f7461','92b69a'],
    'dark-stone': ['stone',15,1.5,'263833','3f584d','778c76'],
    'fine-stone': ['stone',12,1.2,'3b4a3a','6f7758','a2a887'],
    'tidal-sand': ['tidal',15,2.0,'84603c','b88854','f6d89e'],
    'tidal-foam': ['tidal',14,3.0,'537e70','93c6aa','e6f4d8'],
    'coral-sand': ['tidal',16,3.0,'a57b60','c28b87','f1b9af'],
    'water-foam': ['water',17,3.4,'3794a6','89d4cf','eafff2'],
    'frost-flake': ['snow',16,3.1,'6ca6be','aeccdd','e3f6f8'],
    'ice-block': ['block',18,2.2,'739fb9','a1c8d9','dbf0f4'],
    'clear-ice': ['ice',16,1.3,'3c7898','7ab2d0','bce9f6'],
    'snow-foam': ['snow',18,3.6,'a3c8d7','d2e7ed','f2ffff'],
    'ice-light': ['ice',13,2.0,'5f9cb9','9bd0e2','e0fbfc'],
    'gray-ice': ['ice',12,1.2,'526f81','80a5ba','b3d5df'],
    'ember-stone': ['lava',16,1.5,'482b2a','82504a','c98260'],
    'ember-block': ['lava',17,1.3,'3b272d','6d454b','d78363'],
    'basalt': ['lava',15,1.1,'352831','58404b','a87263'],
    'red-earth': ['earth',15,2.9,'824731','aa6547','ce8d66'],
    'fine-red': ['clay',12,1.5,'814630','ad6747','ce9370'],
    'packed-red': ['clay',14,1.6,'764734','aa684d','cf9472'],
    'moon-slate': ['stone',14,1.9,'223e56','386b88','78aac2'],
    'blue-setts': ['block',15,1.5,'244355','3d6d83','79b4c5'],
};

// Floor, bevel, and worn edge based on the stones beneath each Roman route.
const templePalette = {
    25: ['45423b', '3d3932', '646056'],
    26: ['414035', '39372c', '605e50'],
    27: ['43423a', '3b3931', '626055'],
    28: ['444237', '3c392e', '636052'],
    29: ['46433b', '3e3a32', '656156'],
    30: ['46433a', '3e3a31', '656155'],
    31: ['434339', '3b3a30', '626154'],
    32: ['404039', '383730', '5f5e54'],
    33: ['434139', '3b3830', '625f54'],
    34: ['48423b', '403932', '676056'],
    35: ['444139', '3c3830', '635f54'],
    36: ['40413a', '383831', '5f5f55'],
};

module.exports = { themes, groups, materials, templePalette };
