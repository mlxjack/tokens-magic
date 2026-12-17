# Converte as artes da pasta Printi em WebP otimizadas pro site + gera tokens.json
import os, json, sys
from PIL import Image
SRC = r"C:/Users/junir/OneDrive/Desktop/tokens/Printi"
OUT = r"E:/Claude/tokens-magic/docs/img"
T = [  # id, nome, linha, mockup, frente, verso
 ("food-blood-1","Food // Blood","Edição I","Mockup - Sangue e comifa v1.png","Sangue e comifa v1 - Hambúrguer explosivo em espiral.png","Sangue e comifa v1 - Morcego de sangue na xícara.png"),
 ("food-blood-2","Food // Blood","Edição II","Mockup - Sangue e comifa v2.png","Sangue e comifa v2 - Onda de ramen dourado.png","Sangue e comifa v2 - Token de sangue em estilo punk.png"),
 ("food-blood-3","Food // Blood","Edição III","Mockup - Sangue e comifa v3.png","Sangue e comifa v3 - Pudim dourado na gruta de cristal.png","Sangue e comifa v3 - Sangue em erupção e corvos.png"),
 ("goblin-saproling-1","Goblin // Saproling","Edição I","Mockup - Sap - goblin 1.png","Sap - goblin 1 - Goblin turquesa preso no chiclete.png","Sap - goblin 1 - Saprólingo acrobata em espiral de sementes.png"),
 ("goblin-saproling-2","Goblin // Saproling","Edição II","Mockup - Sap - goblin 2.png","Sap - goblin 2 - Goblin ladrão de colheres.png","Sap - goblin 2 - Saproling mandrágora no vaso rachado.png"),
 ("goblin-saproling-3","Goblin // Saproling","Edição III","Mockup - Sap - goblin 3.png","Sap - goblin 3 - Goblin rei do caracol veloz.png","Sap - goblin 3 - Saproling de alcachofra e líquens.png"),
 ("clue-treasure-1","Clue // Treasure","Edição I","Mockup - Tesouro pista.png","Tesouro pista frente.png","Tesouro pista verso.png"),
 ("treasure-clue-2","Treasure // Clue","Edição II","Mockup - Tesouro pista v2.png","Tesouro pista frente v2.png","Tesouro pista verso v2.png"),
 ("treasure-clue-3","Treasure // Clue","Edição III","Mockup - Tesouro pista v3.png","Tesouro pista frente v3.png","Tesouro pista verso v3.png"),
 ("eldrazi-spirit-1","Eldrazi Spawn // Spirit","Edição I","Mockup - espirito e eldrazi v1.png","espirito e eldrazi v1 - Eldrazi Spawn dourado no vazio.png","espirito e eldrazi v1 - Espírito espectral em chama dourada.png"),
 ("eldrazi-spirit-2","Eldrazi Spawn // Spirit","Edição II","Mockup - espirito e eldrazi v2.png","espirito e eldrazi v2 - Eldrazi eclode do casulo cristalino.png","espirito e eldrazi v2 - Fantasma voador no zíper gigante.png"),
 ("bird-squirrel-1","Bird // Squirrel","Edição I","Mockup - esquilo e passaro v1.png","esquilo e passaro v1 - Canário dourado rompe bule rachado.png","esquilo e passaro v1 - Esquilo dourado de cabeça para baixo.png"),
 ("squirrel-bird-2","Squirrel // Bird","Edição II","Mockup - esquilo e passaro v2.png","esquilo e passaro v2 - Esquilo roxo na laranja gigante.png","esquilo e passaro v2 - Flamingo voador entre fatias cítricas.png"),
 ("bird-squirrel-3","Bird // Squirrel","Edição III","Mockup - esquilo e passaro v3.png","esquilo e passaro v3 - Coruja de marfim entre samambaias e mariposas.png","esquilo e passaro v3 - Esquilo místico com bolota brilhante.png"),
 ("monarch-manapool-1","The Monarch // Mana Pool","Edição I","Mockup - monarca e pool v1.png","monarca e pool v1 - O monarca caracol coroado.png","monarca e pool v1 - Painel de mana em pixel art.png"),
 ("monarch-manapool-2","The Monarch // Mana Pool","Edição II","Mockup - monarca e pool v2.png","monarca e pool v2 - A coroa derretida do monarca.png","monarca e pool v2 - Rastreador de mana psicodélico.png"),
 ("zombie-soldier-1","Zombie // Soldier","Edição I","Mockup - zumbi soldado.png","zumbi soldado costas.png","zumbi soldado frente.png"),
 ("zombie-soldier-2","Zombie // Soldier","Edição II","Mockup - zumbi soldado v2.png","zumbi soldado costas v2.png","zumbi soldado frente v2.png"),
 ("dragon-5-6-1","Dragon 5/5 // Dragon 6/6","Edição I","Mockup - Dragão 5 e 6 v1.png","Dragão 5 e 6 v1 - Dragão adormecido sob aurora boreal.png","Dragão 5 e 6 v1 Dragão vermelho de cabeça para baixo.png"),
 ("dragon-6-5-2","Dragon 6/6 // Dragon 5/5","Edição II","Mockup - Dragão 5 e 6 v2.png","Dragão 5 e 6 v2 - Dragão escarlate entre bétulas.png","Dragão 5 e 6 v2 -Dragão gótico com asas de vitral.png"),
 ("elf-ninja-1","Elf Warrior // Ninja","Edição I","Mockup - Elf e Ninja.png","Elf e Ninja - Investida élfica sobre besouro turquesa.png","Elf e Ninja - Ninja surfando em um tsuru gigante.png"),
]
def save(src, dst, w, q):
    if os.path.exists(os.path.join(OUT, dst)): return
    im = Image.open(os.path.join(SRC, src)).convert("RGB")
    h = round(im.height * w / im.width)
    im.resize((w, h), Image.LANCZOS).save(os.path.join(OUT, dst), "WEBP", quality=q, method=6)
data = []
for tid, name, ed, mk, fr, vs in T:
    save(mk, f"{tid}-mockup.webp", 1400, 82)
    save(mk, f"{tid}-thumb.webp", 760, 78)
    save(fr, f"{tid}-a.webp", 900, 85)
    save(vs, f"{tid}-b.webp", 900, 85)
    a, b = [s.strip() for s in name.split("//")]
    data.append({"id": tid, "name": name, "edition": ed, "faceA": a, "faceB": b})
json.dump(data, open(r"E:/Claude/tokens-magic/docs/tokens.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print(len(data), "tokens")
