# Tokens Lisérgicos · lista de pedidos

Site (GitHub Pages, pasta `docs/`) pra galera listar quantos tokens dupla-face quer de cada arte.
R$ 5 cada, mínimo de 10 por arte somando os pedidos de todo mundo.

- `docs/` — site estático (HTML/CSS/JS + GSAP via CDN)
- `worker/` — API na Cloudflare (Worker + Durable Object) que guarda os pedidos
- `build_images.py` — regera as imagens WebP a partir das artes originais

Admin: abra o site com `#admin` no fim do endereço e cole a chave (guardada só localmente).
