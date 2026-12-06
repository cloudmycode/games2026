/* Local presentation transport. Purchases, progress and gameplay stay in Cocos. */
(() => {
 let homeState, homeModels, resultState, resultModels;
 const post = (type, values = {}) => NativeDrift.postMessage(JSON.stringify({ type, ...values }));
 const checker = document.getElementById('checker');
 if (checker) new MutationObserver(() => post('presentation-visibility', { transition: checker.classList.contains('running') })).observe(checker, { attributes: true, attributeFilter: ['class'] });
 window.NativeDriftUI = {
  receive(message) {
   switch (message.type) {
    case 'home-connect':
     homeState = message.state; homeModels = message.models;
     window.DriftFrontEnd.connect({
      state: () => homeState, models: () => homeModels,
      command: (action, value, amount) => post('home-command', { action, value, amount }),
      unlockAudio: () => post('unlock-audio'),
     });
     window.DriftRaceResults.connect({ state: () => resultState, models: () => resultModels,
      command: action => post('result-command', { action }) });
     window.DriftFrontEnd.ready.then(() => post('ready'));
     break;
    case 'home-open': homeState = message.state; window.DriftFrontEnd.open(message.page); break;
    case 'home-hide': window.DriftFrontEnd.hide(); break;
    case 'home-state': homeState = message.state; window.DriftFrontEnd.sync(); break;
    case 'home-models': homeModels = message.models; window.DriftFrontEnd.updateModels(homeModels); break;
    case 'result-models': resultModels = message.models; break;
    case 'result-state': resultState = message.state; window.DriftRaceResults.sync(); break;
    case 'result-hide': window.DriftRaceResults.hide(); break;
    case 'transition':
     if (!window.DriftFrontEnd.transition(() => post('transition-commit', { id: message.id }),
      () => post('transition-complete', { id: message.id }))) {
      post('transition-commit', { id: message.id }); post('transition-complete', { id: message.id });
     }
     break;
    case 'game-ready': window.dispatchEvent(new Event('national-drift:ready')); break;
   }
  },
  back() { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true })); },
  inspect() { return { page: window.DriftFrontEnd.page, home: window.DriftFrontEnd.active,
   result: window.DriftRaceResults.active, selected: homeState?.selected, cars: homeState?.cars.length }; },
 };
})();
