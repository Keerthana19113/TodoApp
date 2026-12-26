(() => {
  "use strict";

  const STORAGE_KEY = "todoapp.tasks.v1";
  const FILTER_STORAGE_KEY = "todoapp.filter.v1";
  const VALID_FILTERS = new Set(["all", "active", "completed"]);
  const VALID_PRIORITIES = new Set(["high", "medium", "low"]);

  const state = {
    todos: [],
    filter: "all",
    editingId: null,
    feedback: "",
  };

  const elements = {
    form: document.getElementById("todo-form"),
    input: document.getElementById("todo-input"),
    prioritySelect: document.getElementById("priority-select"),
    feedback: document.getElementById("form-feedback"),
    filterBar: document.getElementById("filter-bar"),
    bulkActions: document.getElementById("bulk-actions"),
    toggleAllBtn: document.getElementById("toggle-all-btn"),
    clearCompletedBtn: document.getElementById("clear-completed-btn"),
    todoList: document.getElementById("todo-list"),
    emptyState: document.getElementById("empty-state"),
    emptyTitle: document.getElementById("empty-title"),
    emptyDescription: document.getElementById("empty-description"),
    itemsLeft: document.getElementById("items-left"),
    storageStatus: document.getElementById("storage-status"),
  };

  function generateId() {
    if (window.crypto && typeof window.crypto.randomUUID === "function") {
      return window.crypto.randomUUID();
    }
    return `task-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
  }

  function sanitizeTodo(raw) {
    if (!raw || typeof raw !== "object") return null;
    const text = typeof raw.text === "string" ? raw.text.trim() : "";
    if (!text) return null;

    const priority = VALID_PRIORITIES.has(raw.priority) ? raw.priority : "medium";
    const createdAt = typeof raw.createdAt === "number" ? raw.createdAt : Date.now();
    const updatedAt = typeof raw.updatedAt === "number" ? raw.updatedAt : createdAt;

    return {
      id: typeof raw.id === "string" && raw.id ? raw.id : generateId(),
      text,
      completed: Boolean(raw.completed),
      priority,
      createdAt,
      updatedAt,
    };
  }

  function loadState() {
    try {
      const storedTodos = window.localStorage.getItem(STORAGE_KEY);
      if (storedTodos) {
        const parsed = JSON.parse(storedTodos);
        if (Array.isArray(parsed)) {
          state.todos = parsed.map(sanitizeTodo).filter(Boolean);
        }
      }

      const storedFilter = window.localStorage.getItem(FILTER_STORAGE_KEY);
      if (storedFilter && VALID_FILTERS.has(storedFilter)) {
        state.filter = storedFilter;
      }
    } catch (error) {
      state.todos = [];
      state.filter = "all";
      updateStorageStatus("Local storage unavailable");
    }
  }

  function saveTodos() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state.todos));
      updateStorageStatus(`Saved locally (${state.todos.length} total)`);
    } catch (error) {
      updateStorageStatus("Could not save to localStorage");
    }
  }

  function saveFilter() {
    try {
      window.localStorage.setItem(FILTER_STORAGE_KEY, state.filter);
    } catch (error) {
      // Non-critical if filter preference cannot be saved.
    }
  }

  function updateStorageStatus(message) {
    elements.storageStatus.textContent = message;
  }

  function getFilteredTodos() {
    if (state.filter === "active") {
      return state.todos.filter((todo) => !todo.completed);
    }
    if (state.filter === "completed") {
      return state.todos.filter((todo) => todo.completed);
    }
    return state.todos;
  }

  function getCounts() {
    const total = state.todos.length;
    const completed = state.todos.reduce((acc, todo) => acc + (todo.completed ? 1 : 0), 0);
    const active = total - completed;
    return { all: total, active, completed };
  }

  function formatTimestamp(timestamp) {
    return new Date(timestamp).toLocaleString([], {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  function createTodoElement(todo) {
    const li = document.createElement("li");
    li.className = `todo-item${todo.completed ? " is-completed" : ""}`;
    li.dataset.id = todo.id;

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.className = "todo-checkbox";
    checkbox.checked = todo.completed;
    checkbox.dataset.action = "toggle";
    checkbox.setAttribute("aria-label", `Mark "${todo.text}" as ${todo.completed ? "active" : "completed"}`);
    li.appendChild(checkbox);

    if (state.editingId === todo.id) {
      const editInput = document.createElement("input");
      editInput.type = "text";
      editInput.className = "edit-input";
      editInput.value = todo.text;
      editInput.maxLength = 180;
      editInput.dataset.role = "edit-input";
      editInput.setAttribute("aria-label", "Edit task title");

      const actions = document.createElement("div");
      actions.className = "todo-actions";

      const saveBtn = document.createElement("button");
      saveBtn.type = "button";
      saveBtn.className = "action-btn save-btn";
      saveBtn.textContent = "Save";
      saveBtn.dataset.action = "save-edit";

      const cancelBtn = document.createElement("button");
      cancelBtn.type = "button";
      cancelBtn.className = "action-btn";
      cancelBtn.textContent = "Cancel";
      cancelBtn.dataset.action = "cancel-edit";

      actions.append(saveBtn, cancelBtn);
      li.append(editInput, actions);
      return li;
    }

    const content = document.createElement("div");
    content.className = "todo-content";

    const mainRow = document.createElement("div");
    mainRow.className = "todo-main-row";

    const textSpan = document.createElement("span");
    textSpan.className = "todo-text";
    textSpan.textContent = todo.text;
    textSpan.dataset.action = "start-edit";
    textSpan.title = "Double-click to edit";

    const priorityTag = document.createElement("button");
    priorityTag.type = "button";
    priorityTag.className = `priority-tag priority-${todo.priority}`;
    priorityTag.textContent = todo.priority;
    priorityTag.dataset.action = "cycle-priority";
    priorityTag.title = "Click to change priority";
    priorityTag.setAttribute("aria-label", `Priority ${todo.priority}. Click to cycle.`);

    mainRow.append(textSpan, priorityTag);

    const meta = document.createElement("span");
    meta.className = "todo-meta";
    const timeLabel = todo.updatedAt > todo.createdAt ? "Updated" : "Created";
    meta.textContent = `${timeLabel} ${formatTimestamp(todo.updatedAt)}`;

    content.append(mainRow, meta);

    const actions = document.createElement("div");
    actions.className = "todo-actions";

    const editBtn = document.createElement("button");
    editBtn.type = "button";
    editBtn.className = "action-btn";
    editBtn.textContent = "Edit";
    editBtn.dataset.action = "start-edit";
    editBtn.setAttribute("aria-label", `Edit "${todo.text}"`);

    const deleteBtn = document.createElement("button");
    deleteBtn.type = "button";
    deleteBtn.className = "action-btn delete-btn";
    deleteBtn.textContent = "Delete";
    deleteBtn.dataset.action = "delete";
    deleteBtn.setAttribute("aria-label", `Delete "${todo.text}"`);

    actions.append(editBtn, deleteBtn);
    li.append(content, actions);

    return li;
  }

  function renderFilterBar(counts) {
    const filterButtons = elements.filterBar.querySelectorAll(".filter-btn");
    filterButtons.forEach((button) => {
      const filterName = button.dataset.filter;
      const isActive = filterName === state.filter;
      button.classList.toggle("is-active", isActive);
      button.setAttribute("aria-pressed", String(isActive));

      const badge = button.querySelector("[data-count]");
      if (badge && Object.prototype.hasOwnProperty.call(counts, filterName)) {
        badge.textContent = String(counts[filterName]);
      }
    });
  }

  function renderEmptyState(visibleCount, counts) {
    if (visibleCount > 0) {
      elements.emptyState.hidden = true;
      return;
    }

    elements.emptyState.hidden = false;
    if (counts.all === 0) {
      elements.emptyTitle.textContent = "No tasks yet";
      elements.emptyDescription.textContent = "Add your first task above to get started.";
      return;
    }

    if (state.filter === "active") {
      elements.emptyTitle.textContent = "All caught up!";
      elements.emptyDescription.textContent = "Every task is completed. Switch to All or Completed to review them.";
      return;
    }

    if (state.filter === "completed") {
      elements.emptyTitle.textContent = "No completed tasks";
      elements.emptyDescription.textContent = "Check off a task to move it into your completed list.";
    }
  }

  function render() {
    const counts = getCounts();
    const visibleTodos = getFilteredTodos();

    elements.itemsLeft.textContent = `${counts.active} active`;
    elements.feedback.textContent = state.feedback;

    renderFilterBar(counts);

    const allCompleted = counts.all > 0 && counts.active === 0;
    elements.toggleAllBtn.textContent = allCompleted ? "Reopen All" : "Complete All";
    elements.toggleAllBtn.disabled = counts.all === 0;
    elements.clearCompletedBtn.disabled = counts.completed === 0;

    const fragment = document.createDocumentFragment();
    visibleTodos.forEach((todo) => {
      fragment.appendChild(createTodoElement(todo));
    });

    elements.todoList.replaceChildren(fragment);
    renderEmptyState(visibleTodos.length, counts);

    if (state.editingId) {
      const escapedId =
        window.CSS && typeof window.CSS.escape === "function"
          ? window.CSS.escape(state.editingId)
          : state.editingId;
      const activeEditInput = elements.todoList.querySelector(
        `[data-id="${escapedId}"] [data-role="edit-input"]`
      );
      if (activeEditInput) {
        activeEditInput.focus();
        activeEditInput.setSelectionRange(
          activeEditInput.value.length,
          activeEditInput.value.length
        );
      }
    }
  }

  // CRUD & State Mutations
  function addTodo(text, priority) {
    const trimmed = text.trim();
    if (!trimmed) {
      state.feedback = "Please enter a task description before adding.";
      render();
      return false;
    }

    const now = Date.now();
    state.todos.unshift({
      id: generateId(),
      text: trimmed,
      completed: false,
      priority: VALID_PRIORITIES.has(priority) ? priority : "medium",
      createdAt: now,
      updatedAt: now,
    });

    state.feedback = "";
    saveTodos();
    render();
    return true;
  }

  function toggleTodo(id) {
    const target = state.todos.find((todo) => todo.id === id);
    if (!target) return;

    target.completed = !target.completed;
    target.updatedAt = Date.now();
    saveTodos();
    render();
  }

  function startEditing(id) {
    if (!state.todos.some((todo) => todo.id === id)) return;
    state.editingId = id;
    state.feedback = "";
    render();
  }

  function commitEdit(id, nextText) {
    const trimmed = nextText.trim();
    if (!trimmed) {
      state.feedback = "Task text cannot be empty. Edit cancelled.";
      state.editingId = null;
      render();
      return;
    }

    const target = state.todos.find((todo) => todo.id === id);
    if (target && target.text !== trimmed) {
      target.text = trimmed;
      target.updatedAt = Date.now();
      saveTodos();
    }

    state.editingId = null;
    state.feedback = "";
    render();
  }

  function cancelEdit() {
    state.editingId = null;
    render();
  }

  function cyclePriority(id) {
    const order = ["low", "medium", "high"];
    const target = state.todos.find((todo) => todo.id === id);
    if (!target) return;

    const currentIndex = order.indexOf(target.priority);
    target.priority = order[(currentIndex + 1) % order.length];
    target.updatedAt = Date.now();
    saveTodos();
    render();
  }

  function deleteTodo(id) {
    const initialLength = state.todos.length;
    state.todos = state.todos.filter((todo) => todo.id !== id);
    if (state.todos.length === initialLength) return;

    if (state.editingId === id) {
      state.editingId = null;
    }
    saveTodos();
    render();
  }

  function toggleAllTodos() {
    if (state.todos.length === 0) return;
    const shouldComplete = state.todos.some((todo) => !todo.completed);
    const now = Date.now();

    state.todos.forEach((todo) => {
      if (todo.completed !== shouldComplete) {
        todo.completed = shouldComplete;
        todo.updatedAt = now;
      }
    });

    saveTodos();
    render();
  }

  function clearCompletedTodos() {
    const nextTodos = state.todos.filter((todo) => !todo.completed);
    if (nextTodos.length === state.todos.length) return;

    state.todos = nextTodos;
    if (state.editingId && !state.todos.some((todo) => todo.id === state.editingId)) {
      state.editingId = null;
    }
    saveTodos();
    render();
  }

  function setFilter(nextFilter) {
    if (!VALID_FILTERS.has(nextFilter) || state.filter === nextFilter) return;
    state.filter = nextFilter;
    state.editingId = null;
    saveFilter();
    render();
  }

  // Event Listeners (including delegated listeners on containers)
  function bindEvents() {
    elements.form.addEventListener("submit", (event) => {
      event.preventDefault();
      const added = addTodo(elements.input.value, elements.prioritySelect.value);
      if (added) {
        elements.input.value = "";
        elements.input.focus();
      }
    });

    elements.input.addEventListener("input", () => {
      if (state.feedback) {
        state.feedback = "";
        elements.feedback.textContent = "";
      }
    });

    // Delegated click listener for filter buttons
    elements.filterBar.addEventListener("click", (event) => {
      const button = event.target.closest("[data-filter]");
      if (!button) return;
      setFilter(button.dataset.filter);
    });

    // Delegated click listener for bulk actions
    elements.bulkActions.addEventListener("click", (event) => {
      const button = event.target.closest("[data-action]");
      if (!button) return;

      if (button.dataset.action === "toggle-all") {
        toggleAllTodos();
      } else if (button.dataset.action === "clear-completed") {
        clearCompletedTodos();
      }
    });

    // Delegated click listener on the dynamic todo list
    elements.todoList.addEventListener("click", (event) => {
      const actionTarget = event.target.closest("[data-action]");
      const itemEl = event.target.closest(".todo-item");
      if (!actionTarget || !itemEl) return;

      const { id } = itemEl.dataset;
      const { action } = actionTarget.dataset;

      if (action === "delete") {
        deleteTodo(id);
      } else if (action === "start-edit" && actionTarget.tagName === "BUTTON") {
        startEditing(id);
      } else if (action === "save-edit") {
        const editInput = itemEl.querySelector('[data-role="edit-input"]');
        if (editInput) commitEdit(id, editInput.value);
      } else if (action === "cancel-edit") {
        cancelEdit();
      } else if (action === "cycle-priority") {
        cyclePriority(id);
      }
    });

    // Delegated change listener for checkboxes
    elements.todoList.addEventListener("change", (event) => {
      const checkbox = event.target.closest('input[type="checkbox"][data-action="toggle"]');
      const itemEl = event.target.closest(".todo-item");
      if (!checkbox || !itemEl) return;
      toggleTodo(itemEl.dataset.id);
    });

    // Delegated double-click listener on task text to enter edit mode
    elements.todoList.addEventListener("dblclick", (event) => {
      const textEl = event.target.closest('.todo-text[data-action="start-edit"]');
      const itemEl = event.target.closest(".todo-item");
      if (!textEl || !itemEl) return;
      startEditing(itemEl.dataset.id);
    });

    // Delegated keyboard handling for inline edit input
    elements.todoList.addEventListener("keydown", (event) => {
      const editInput = event.target.closest('[data-role="edit-input"]');
      const itemEl = event.target.closest(".todo-item");
      if (!editInput || !itemEl) return;

      if (event.key === "Enter") {
        event.preventDefault();
        commitEdit(itemEl.dataset.id, editInput.value);
      } else if (event.key === "Escape") {
        event.preventDefault();
        cancelEdit();
      }
    });

    // Keep state in sync if localStorage is updated from another tab
    window.addEventListener("storage", (event) => {
      if (event.key === STORAGE_KEY || event.key === FILTER_STORAGE_KEY) {
        state.editingId = null;
        loadState();
        render();
      }
    });
  }

  function init() {
    loadState();
    bindEvents();
    render();
    updateStorageStatus(
      state.todos.length > 0
        ? `Restored ${state.todos.length} task${state.todos.length === 1 ? "" : "s"}`
        : "Saved locally"
    );
  }

  init();
})();
