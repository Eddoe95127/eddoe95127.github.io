// 手機版選單開關＋價格表搜尋
document.addEventListener('DOMContentLoaded', function () {
  var b = document.querySelector('.ff-burger'), n = document.querySelector('.ff-nav');
  if (b && n) b.addEventListener('click', function () { n.classList.toggle('open'); });
  document.querySelectorAll('.ff-search').forEach(function (inp) {
    var box = document.getElementById(inp.dataset.target);
    inp.addEventListener('input', function () {
      var q = inp.value.trim().toLowerCase().replace(/\s+/g, '');
      box.querySelectorAll('.ff-card').forEach(function (c) {
        var t = (c.dataset.name || '').toLowerCase().replace(/\s+/g, '');
        c.classList.toggle('ff-hide', q && t.indexOf(q) < 0);
      });
    });
  });
});
