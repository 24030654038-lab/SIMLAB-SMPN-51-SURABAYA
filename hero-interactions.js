document.addEventListener('DOMContentLoaded', () => {
  const board = document.querySelector('.hero-lab-emojis');
  if (!board) return;
  let drag = null;
  let suppressClick = null;
  const animateTap = button => {
    button.classList.remove('is-tapped');
    void button.offsetWidth;
    button.classList.add('is-tapped');
    window.setTimeout(() => button.classList.remove('is-tapped'), 420);
  };
  board.querySelectorAll('button').forEach(button => {
    button.addEventListener('pointerdown', event => {
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      const boardRect = board.getBoundingClientRect();
      const iconRect = button.getBoundingClientRect();
      button.style.right = 'auto';
      button.style.bottom = 'auto';
      button.style.left = `${iconRect.left - boardRect.left}px`;
      button.style.top = `${iconRect.top - boardRect.top}px`;
      drag = { button, pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, left: iconRect.left - boardRect.left, top: iconRect.top - boardRect.top, moved: false };
      button.classList.add('is-dragging');
      button.setPointerCapture(event.pointerId);
      event.preventDefault();
    });
    button.addEventListener('pointermove', event => {
      if (!drag || drag.button !== button || drag.pointerId !== event.pointerId) return;
      const dx = event.clientX - drag.startX;
      const dy = event.clientY - drag.startY;
      if (Math.abs(dx) + Math.abs(dy) > 4) drag.moved = true;
      const maxLeft = Math.max(0, board.clientWidth - button.offsetWidth);
      const maxTop = Math.max(0, board.clientHeight - button.offsetHeight);
      button.style.left = `${Math.min(maxLeft, Math.max(0, drag.left + dx))}px`;
      button.style.top = `${Math.min(maxTop, Math.max(0, drag.top + dy))}px`;
    });
    const finishDrag = event => {
      if (!drag || drag.button !== button || drag.pointerId !== event.pointerId) return;
      if (drag.moved) suppressClick = button;
      button.classList.remove('is-dragging');
      if (button.hasPointerCapture(event.pointerId)) button.releasePointerCapture(event.pointerId);
      drag = null;
    };
    button.addEventListener('pointerup', finishDrag);
    button.addEventListener('pointercancel', finishDrag);
    button.addEventListener('click', event => {
      if (suppressClick === button) { event.preventDefault(); suppressClick = null; return; }
      animateTap(button);
    });
  });
});