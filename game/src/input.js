// 键盘 + 鼠标输入：WASD/方向键移动，数字键切工具，B 开建造，E 互动，Q 吃东西
export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.mouse = { x: 0, y: 0, down: false, clicked: null, rightClicked: null };
    this._pressed = new Set(); // 本帧新按下的键（供菜单等一次性消费）
    this._wheel = 0;

    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      this.keys.add(e.code);
      this._pressed.add(e.code);
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab', 'Space'].includes(e.code)) e.preventDefault();
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => { this.keys.clear(); this.mouse.down = false; });

    const updatePos = (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouse.x = (e.clientX - r.left) * (canvas.width / r.width);
      this.mouse.y = (e.clientY - r.top) * (canvas.height / r.height);
    };
    canvas.addEventListener('mousemove', updatePos);
    canvas.addEventListener('mousedown', (e) => {
      if (e.button === 0) {
        updatePos(e); // 点击本身也要刷新坐标，不能依赖之前是否有 mousemove
        this.mouse.down = true;
        this.mouse.clicked = { x: this.mouse.x, y: this.mouse.y };
      }
    });
    window.addEventListener('mouseup', (e) => { if (e.button === 0) this.mouse.down = false; });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  down(code) { return this.keys.has(code); }
  pressed(code) { return this._pressed.has(code); }
  consumePressed(code) {
    if (this._pressed.has(code)) { this._pressed.delete(code); return true; }
    return false;
  }
  consumeClick() {
    const c = this.mouse.clicked;
    this.mouse.clicked = null;
    return c;
  }
  endFrame() { this._pressed.clear(); }

  moveVector() {
    let x = 0, y = 0;
    if (this.down('KeyA') || this.down('ArrowLeft')) x -= 1;
    if (this.down('KeyD') || this.down('ArrowRight')) x += 1;
    if (this.down('KeyW') || this.down('ArrowUp')) y -= 1;
    if (this.down('KeyS') || this.down('ArrowDown')) y += 1;
    if (x !== 0 && y !== 0) { x *= Math.SQRT1_2; y *= Math.SQRT1_2; }
    return { x, y };
  }
}
