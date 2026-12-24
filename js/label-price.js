// برچسب ۴۰×۲۵ میلی‌متر روی A4 همراه قیمت فروش
document.head.insertAdjacentHTML('beforeend', `<style>
@media print {
  @page { size: A4 portrait; margin: 5mm; }
  #label-print-area { display: grid !important; grid-template-columns: repeat(4, 40mm) !important; grid-auto-rows: 25mm !important; gap: 2mm !important; width: 166mm !important; margin: 0 auto !important; }
  .barcode-label { width: 40mm !important; height: 25mm !important; padding: 1mm !important; break-inside: avoid; border: 1px dashed #999; }
  .barcode-label svg { width: 36mm !important; height: 8mm !important; }
  .barcode-label .label-price { font: bold 8pt Tahoma; line-height: 3.5mm; }
}
</style>`);
const printNow = window.print.bind(window);
window.print = () => {
  document.querySelectorAll('#label-print-area .barcode-label').forEach((label, i) => {
    const price = Number(selectedBarcodeLabels[i]?.sale_price);
    if (price > 0) label.insertAdjacentHTML('beforeend',
      `<div class="label-price">${price.toLocaleString('fa-IR')} تومان</div>`);
  });
  printNow();
};
