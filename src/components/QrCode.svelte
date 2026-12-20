<script>
  // Fabrique un QR code (en image vectorielle) à partir d'un texte.
  import qrcode from 'qrcode-generator';

  export let texte = '';

  $: svg = fabriquer(texte);

  function fabriquer(t) {
    try {
      const qr = qrcode(0, 'M');
      qr.addData(t);
      qr.make();
      return qr.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
    } catch {
      return '';
    }
  }
</script>

<div class="qr" role="img" aria-label="QR code pour rejoindre le salon">{@html svg}</div>
