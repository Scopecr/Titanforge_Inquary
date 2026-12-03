  const $ = id => document.getElementById(id);
  const WHATSAPP_NUMBER = '17879804012';
  const pad = n => String(n).padStart(2, '0');
  const dateInput = $('date');
  let dateBoundaryTimer = null;
  function localDateValue(date) {
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  }
  function validateDateInput() {
    if (!dateInput.value) {
      dateInput.setCustomValidity('');
      return false;
    }
    const invalid = dateInput.value < dateInput.min;
    dateInput.setCustomValidity(invalid ? 'Choose a date starting tomorrow.' : '');
    return !invalid;
  }
  function updateDateBoundary() {
    const now = new Date();
    const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    dateInput.min = localDateValue(tomorrow);
    validateDateInput();
    window.clearTimeout(dateBoundaryTimer);
    const delay = Math.max(1000, tomorrow.getTime() - now.getTime() + 100);
    dateBoundaryTimer = window.setTimeout(updateDateBoundary, delay);
  }
  dateInput.addEventListener('input', validateDateInput);
  dateInput.addEventListener('change', validateDateInput);
  dateInput.addEventListener('focus', updateDateBoundary);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) updateDateBoundary();
  });
  updateDateBoundary();

  const notesPickers = [
    { root: $('notesPicker'), button: $('notesButton'), display: $('notesDisplay'), input: $('notes'), listbox: $('notesListbox'), field: 'notes', placeholder: 'Choose an item' },
    { root: $('notes2Picker'), button: $('notes2Button'), display: $('notes2Display'), input: $('notes2'), listbox: $('notes2Listbox'), field: 'notes2', placeholder: 'Choose a quantity' }
  ].map(picker => ({
    ...picker,
    options: Array.from(picker.listbox.querySelectorAll('[role="option"]')),
    activeIndex: -1,
    typeahead: '',
    typeaheadTimer: null
  }));
  const itemPicker = notesPickers[0];
  const quantityPicker = notesPickers[1];
  const savedNotes = [];
  const saveNotesButton = $('saveNotes');
  const cancelNotesEditButton = $('cancelNotesEdit');
  const notesStatus = $('notesStatus');
  const savedNotesList = $('savedNotesList');
  const savedNotesEmpty = $('savedNotesEmpty');
  let editingKey = null;

  function selectedOptions(picker) {
    return picker.options.filter(option => option.getAttribute('aria-selected') === 'true');
  }

  function chosenOption(picker) {
    return selectedOptions(picker)[0] || null;
  }

  function pairKey(itemValue, quantityValue) {
    return JSON.stringify([itemValue, quantityValue]);
  }

  function pairFromSelections() {
    const item = chosenOption(itemPicker);
    const quantity = chosenOption(quantityPicker);
    if (!item || !quantity) return null;
    const detail = item.querySelector('.notes-picker__option-detail');
    return {
      key: pairKey(item.dataset.value, quantity.dataset.value),
      itemValue: item.dataset.value,
      label: item.querySelector('.notes-picker__option-main').textContent.trim(),
      detail: detail ? detail.textContent.trim() : '',
      quantityValue: quantity.dataset.value
    };
  }

  function updateSaveButton() {
    const candidate = pairFromSelections();
    const editing = editingKey ? savedNotes.find(note => note.key === editingKey) : null;
    const duplicate = candidate && savedNotes.some(note => note.key === candidate.key && note.key !== editingKey);
    const unchanged = editing && candidate && editing.key === candidate.key;
    saveNotesButton.textContent = editingKey ? 'Update pair' : 'Save item and quantity';
    saveNotesButton.disabled = !candidate || Boolean(duplicate) || Boolean(unchanged);
    cancelNotesEditButton.hidden = !editingKey;
  }

  function renderPicker(picker) {
    const selected = chosenOption(picker);
    picker.input.value = selected ? selected.dataset.value : '';
    picker.display.replaceChildren();
    if (!selected) {
      const placeholder = document.createElement('span');
      placeholder.textContent = picker.placeholder;
      picker.display.appendChild(placeholder);
      picker.button.classList.add('is-placeholder');
    } else {
      picker.button.classList.remove('is-placeholder');
      const main = document.createElement('span');
      main.className = 'notes-picker__selected-main';
      main.textContent = selected.querySelector('.notes-picker__option-main').textContent.trim();
      picker.display.appendChild(main);
      const detail = selected.querySelector('.notes-picker__option-detail');
      if (detail) {
        const detailText = document.createElement('span');
        detailText.className = 'notes-picker__detail';
        detailText.textContent = detail.textContent.trim();
        picker.display.appendChild(detailText);
      }
    }
    updateSaveButton();
  }

  function renderSavedNotes() {
    savedNotesList.replaceChildren();
    savedNotesEmpty.hidden = savedNotes.length > 0;
    savedNotes.forEach(note => {
      const item = document.createElement('li');
      item.className = 'saved-notes-item';
      const label = document.createElement('span');
      label.className = 'saved-notes-label';
      const main = document.createElement('span');
      main.className = 'notes-picker__option-main';
      main.textContent = note.label;
      label.appendChild(main);
      if (note.detail) {
        const detail = document.createElement('span');
        detail.className = 'notes-picker__detail';
        detail.textContent = note.detail;
        label.appendChild(detail);
      }
      label.appendChild(document.createTextNode(` × ${note.quantityValue}`));

      const actions = document.createElement('span');
      actions.className = 'saved-notes-actions';
      const change = document.createElement('button');
      change.type = 'button';
      change.className = 'saved-notes-edit';
      change.textContent = 'Change';
      change.setAttribute('aria-label', `Change ${note.label}, quantity ${note.quantityValue}`);
      change.addEventListener('click', () => editSavedNote(note.key));
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'saved-notes-remove';
      remove.textContent = 'Remove';
      remove.setAttribute('aria-label', `Remove ${note.label}, quantity ${note.quantityValue}`);
      remove.addEventListener('click', () => removeSavedNote(note.key));
      actions.append(change, remove);
      item.append(label, actions);
      savedNotesList.appendChild(item);
    });
    updateSaveButton();
  }

  function setPickerSelection(picker, value) {
    picker.options.forEach(option => option.setAttribute('aria-selected', String(option.dataset.value === value)));
    renderPicker(picker);
  }

  function editSavedNote(key) {
    const note = savedNotes.find(item => item.key === key);
    if (!note) return;
    editingKey = key;
    setPickerSelection(itemPicker, note.itemValue);
    setPickerSelection(quantityPicker, note.quantityValue);
    updateSaveButton();
    notesStatus.textContent = `Changing ${note.label} × ${note.quantityValue}. Choose the item and quantity, then update the pair.`;
  }

  function cancelPairEdit() {
    editingKey = null;
    updateSaveButton();
    notesStatus.textContent = 'Change cancelled. Choose an item and quantity to add another pair.';
  }

  function removeSavedNote(key) {
    const index = savedNotes.findIndex(note => note.key === key);
    if (index < 0) return;
    const [removed] = savedNotes.splice(index, 1);
    if (editingKey === key) editingKey = null;
    renderSavedNotes();
    notesStatus.textContent = `Removed ${removed.label} × ${removed.quantityValue}. Choose an item and quantity to add it again.`;
  }

  function resetNotesDraft() {
    notesPickers.forEach(picker => {
      if (!picker.listbox.hidden) closePicker(picker, false);
      picker.options.forEach(option => {
        option.setAttribute('aria-selected', 'false');
        option.classList.remove('is-active');
        option.tabIndex = -1;
      });
      picker.activeIndex = -1;
      renderPicker(picker);
    });
  }

  function saveCurrentPair() {
    const candidate = pairFromSelections();
    if (!candidate) {
      notesStatus.textContent = 'Choose one item and one quantity before saving.';
      return;
    }
    if (savedNotes.some(note => note.key === candidate.key && note.key !== editingKey)) {
      notesStatus.textContent = 'That item and quantity pair is already saved.';
      return;
    }
    if (editingKey) {
      const index = savedNotes.findIndex(note => note.key === editingKey);
      if (index >= 0) savedNotes[index] = candidate;
      notesStatus.textContent = `Updated ${candidate.label} × ${candidate.quantityValue}.`;
    } else {
      savedNotes.push(candidate);
      notesStatus.textContent = `Saved ${candidate.label} × ${candidate.quantityValue}. Choose another item and quantity to add a pair.`;
    }
    editingKey = null;
    resetNotesDraft();
    renderSavedNotes();
  }

  function setActiveOption(picker, index) {
    if (!picker.options.length) return;
    picker.activeIndex = (index + picker.options.length) % picker.options.length;
    picker.options.forEach((option, i) => {
      const active = i === picker.activeIndex;
      option.classList.toggle('is-active', active);
      option.tabIndex = active ? 0 : -1;
    });
    picker.options[picker.activeIndex].focus();
    picker.options[picker.activeIndex].scrollIntoView({ block: 'nearest' });
  }

  function openPicker(picker) {
    picker.listbox.hidden = false;
    picker.button.setAttribute('aria-expanded', 'true');
    const selectedIndex = picker.options.findIndex(option => option.getAttribute('aria-selected') === 'true');
    setActiveOption(picker, selectedIndex >= 0 ? selectedIndex : 0);
  }

  function closePicker(picker, returnFocus) {
    picker.listbox.hidden = true;
    picker.button.setAttribute('aria-expanded', 'false');
    picker.activeIndex = -1;
    picker.options.forEach(option => {
      option.classList.remove('is-active');
      option.tabIndex = -1;
    });
    if (returnFocus) picker.button.focus();
  }

  function toggleOption(picker, option) {
    picker.options.forEach(item => item.setAttribute('aria-selected', 'false'));
    option.setAttribute('aria-selected', 'true');
    renderPicker(picker);
    const selectionType = picker === itemPicker ? 'item' : 'quantity';
    notesStatus.textContent = `${selectionType[0].toUpperCase()}${selectionType.slice(1)} chosen. Choose one ${picker === itemPicker ? 'quantity' : 'item'}, then save the pair.`;
    closePicker(picker, true);
  }

  notesPickers.forEach(picker => {
    picker.button.addEventListener('click', () => {
      if (picker.listbox.hidden) openPicker(picker);
      else closePicker(picker, true);
    });
    picker.listbox.addEventListener('click', event => {
      const option = event.target.closest('[role="option"]');
      if (option && picker.listbox.contains(option)) {
        option.focus();
        toggleOption(picker, option);
      }
    });
    picker.listbox.addEventListener('keydown', event => {
      const focusedOption = event.target.closest('[role="option"]');
      const currentIndex = focusedOption ? picker.options.indexOf(focusedOption) : picker.activeIndex;
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        setActiveOption(picker, currentIndex + (event.key === 'ArrowDown' ? 1 : -1));
        return;
      }
      if (event.key === 'Home' || event.key === 'End') {
        event.preventDefault();
        setActiveOption(picker, event.key === 'Home' ? 0 : picker.options.length - 1);
        return;
      }
      if (event.key === ' ' || event.key === 'Enter') {
        event.preventDefault();
        if (focusedOption) toggleOption(picker, focusedOption);
        return;
      }
      if (event.key === 'Escape') {
        event.preventDefault();
        closePicker(picker, true);
        return;
      }
      if (event.key === 'Tab') {
        window.setTimeout(() => closePicker(picker, false), 0);
        return;
      }
      if (event.key.length === 1 && !event.altKey && !event.ctrlKey && !event.metaKey && event.key.trim()) {
        picker.typeahead += event.key.toLocaleLowerCase();
        window.clearTimeout(picker.typeaheadTimer);
        picker.typeaheadTimer = window.setTimeout(() => { picker.typeahead = ''; }, 700);
        let match = picker.options.findIndex(option => option.querySelector('.notes-picker__option-main').textContent.trim().toLocaleLowerCase().startsWith(picker.typeahead));
        if (match < 0) {
          picker.typeahead = event.key.toLocaleLowerCase();
          match = picker.options.findIndex(option => option.querySelector('.notes-picker__option-main').textContent.trim().toLocaleLowerCase().startsWith(picker.typeahead));
        }
        if (match >= 0) {
          event.preventDefault();
          setActiveOption(picker, match);
        }
      }
    });
  });

  saveNotesButton.addEventListener('click', saveCurrentPair);
  cancelNotesEditButton.addEventListener('click', cancelPairEdit);
  document.addEventListener('pointerdown', event => {
    notesPickers.forEach(picker => {
      if (!picker.root.contains(event.target) && !picker.listbox.hidden) closePicker(picker, false);
    });
  });
  notesPickers.forEach(renderPicker);
  renderSavedNotes();

  let haveAllClicked = false;
  $('haveAll').addEventListener('click', () => { haveAllClicked = true; });
  $('go').addEventListener('click', () => { haveAllClicked = false; });

  $('f').addEventListener('submit', event => {
    event.preventDefault();
    const haveAll = haveAllClicked || (event.submitter && event.submitter.id === 'haveAll');
    haveAllClicked = false;
    updateDateBoundary();
    if (!dateInput.value || !validateDateInput()) {
      dateInput.reportValidity();
      return;
    }
    if (haveAll) {
      sendWhatsApp('Equipo: El cliente tiene todo el equipo necesario.');
      return;
    }
    const currentSelection = notesPickers.some(picker => chosenOption(picker));
    const currentPair = pairFromSelections();
    const pairIsSaved = currentPair && savedNotes.some(note => note.key === currentPair.key);
    if (editingKey || (currentSelection && !pairIsSaved)) {
      notesStatus.textContent = 'Save the selected item and quantity pair below before requesting via WhatsApp.';
      saveNotesButton.focus();
      return;
    }
    sendWhatsApp(`Items and quantities:\n${savedNotes.length ? savedNotes.map(note => `- ${note.label}${note.detail ? ` ${note.detail}` : ''} × ${note.quantityValue}`).join('\n') : 'None'}`);
  });

  function sendWhatsApp(equipmentLine) {
    const data = Object.fromEntries(new FormData($('f')));
    const [year, month, day] = data.date.split('-').map(Number);
    const requestedDate = new Intl.DateTimeFormat(undefined, {
      year: 'numeric', month: 'long', day: 'numeric'
    }).format(new Date(year, month - 1, day));
    const message = [
      'Appointment request (pending confirmation)',
      `Name: ${data.name.trim()}`,
      `Phone: ${data.phone.trim()}`,
      `Email: ${data.email.trim()}`,
      `Company: ${data.company.trim() || 'Not provided'}`,
      `Service: ${$('service').selectedOptions[0].textContent}`,
      `Requested date: ${requestedDate}`,
      `Requested time: ${data.time}`,
      equipmentLine
    ].join('\n');

    const whatsappUrl = 'https://wa.me/' + WHATSAPP_NUMBER + '?text=' + encodeURIComponent(message);
    window.location.assign(whatsappUrl);
  }
