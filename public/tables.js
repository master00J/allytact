// Tabellen op een smal scherm worden kaartjes: de kolomnaam komt boven elke waarde te staan.
// Lange waarden, zoals een troepenlijst, krijgen de volle breedte. Heeft een rij maar één knop,
// dan komt die naast de naam te staan.
export function labelCells(root) {
  for (const table of root.querySelectorAll('table.stack')) {
    const labels = [...(table.tHead?.rows[0]?.cells || [])].map(th => th.textContent.trim());
    if (!labels.length) continue;
    for (const body of table.tBodies) for (const row of body.rows) {
      let i = 0;
      for (const cell of row.cells) {
        cell.dataset.l = labels[i] || '';
        cell.classList.toggle('wide', cell.textContent.replace(/\s+/g, ' ').length > 64);
        i += cell.colSpan;
      }
      const last = row.cells[row.cells.length - 1];
      row.classList.toggle('solo', row.cells.length > 2 && last.dataset.l === '' && last.children.length === 1 && last.firstElementChild.matches('.btn,.tag'));
    }
  }
}
