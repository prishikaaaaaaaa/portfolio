// A faint numbered constellation drawn over the hero object (like the reference's
// star-chart overlay). SVG, generated once, fades out as we leave the hero beat.
export class Constellation {
  constructor() {
    this.svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    this.svg.id = "constellation";
    this.svg.setAttribute("preserveAspectRatio", "xMidYMid slice");
    document.body.appendChild(this.svg);
    this._build();
  }

  _build() {
    const W = 1000, H = 1000;
    this.svg.setAttribute("viewBox", `0 0 ${W} ${H}`);

    // Hand-placed nodes roughly over where the crystal sits (centered).
    const nodes = [
      { x: 470, y: 360, n: 74 },
      { x: 590, y: 400, n: 42 },
      { x: 420, y: 520, n: 27 },
      { x: 540, y: 540, n: 27 },
      { x: 600, y: 560, n: 12 },
      { x: 500, y: 300, n: 58 },
    ];
    const links = [[0,1],[0,5],[0,2],[2,3],[3,4],[1,4]];

    let s = "";
    for (const [a, b] of links) {
      s += `<line x1="${nodes[a].x}" y1="${nodes[a].y}" x2="${nodes[b].x}" y2="${nodes[b].y}"/>`;
    }
    for (const nd of nodes) {
      s += `<circle cx="${nd.x}" cy="${nd.y}" r="1.6"/>`;
      s += `<text x="${nd.x + 8}" y="${nd.y - 6}">${nd.n}</text>`;
    }
    this.svg.innerHTML = s;
  }

  show() { this.svg.classList.add("show"); }
  hide() { this.svg.classList.remove("show"); }

  update(progress) {
    // visible only during the hero beat
    if (progress < 0.11) this.show();
    else this.hide();
  }
}
