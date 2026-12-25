// Draws one button per account every time the main process sends new state.
desk.onState(state => {
  document.getElementById('list').replaceChildren(...state.accounts.map(account => {
    const button = document.createElement('button');
    button.textContent = account.name;
    if (account.id === state.active) button.setAttribute('aria-current', 'true');
    button.onclick = () => desk.go(account.id);
    return button;
  }));
});
desk.ready();
