/* =====================================================================
   Árbol de Navidad de los Grados — three.js
   ---------------------------------------------------------------------
   - Las bolas del árbol salen de window.GRADOS (js/grados.js), que se
     genera automáticamente a partir de las fotos de la carpeta /fotos
     ejecutando actualizar-grados.bat.
   - Es un script normal (no módulo) que carga three.js con import()
     dinámico: así funciona tanto con doble clic en index.html como
     desde un servidor web.
   ===================================================================== */

// ---------------------- CONFIGURACIÓN -------------------------------
const CONFIG = {
  titulo: 'Feliz Navidad',
  subtitulo: 'Davante-Medac Sevilla Este',
  frase: 'Cada reto de este curso te acerca a tu futuro profesional. Disfruta de estas fiestas, recarga energía y vuelve con más ganas que nunca.',
  coloresBolas: [0xc8102e, 0xf2c14e, 0x1e88e5, 0x8e24aa, 0xe65100, 0x00897b, 0xd81b60, 0xc0c0c0],
  rotacionAutomatica: true,
};

(async () => {
  const THREE = await import('three');
  const { OrbitControls } = await import('three/addons/controls/OrbitControls.js');
  const { RoomEnvironment } = await import('three/addons/environments/RoomEnvironment.js');
  const { EffectComposer } = await import('three/addons/postprocessing/EffectComposer.js');
  const { RenderPass } = await import('three/addons/postprocessing/RenderPass.js');
  const { UnrealBloomPass } = await import('three/addons/postprocessing/UnrealBloomPass.js');
  const { OutputPass } = await import('three/addons/postprocessing/OutputPass.js');

  // ---------------------- DATOS DE LOS GRADOS ------------------------
  const GRADOS = prepararGrados(window.GRADOS || []);

  document.getElementById('titulo').textContent = CONFIG.titulo;
  document.getElementById('subtitulo').textContent = CONFIG.subtitulo;
  document.getElementById('frase').textContent = CONFIG.frase;

  // ---------------------- ESCENA BÁSICA ------------------------------
  const contenedor = document.getElementById('escena');
  // Móvil: menos carga gráfica (menos copos, fotos más pequeñas, sombras ligeras)
  const MOVIL = Math.min(window.innerWidth, window.innerHeight) < 600 || window.matchMedia('(pointer: coarse)').matches;
  const renderer = new THREE.WebGLRenderer({ antialias: !MOVIL });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, MOVIL ? 1.5 : 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  contenedor.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x07122b);
  scene.fog = new THREE.Fog(0x07122b, 20, 55);

  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.25;

  const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 120);
  camera.position.set(0, 4.4, 15);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0, 4.5, 0); // más alto = el árbol baja y no choca con el texto
  controls.enableDamping = true;
  controls.enablePan = false;
  controls.minDistance = 5;
  controls.maxDistance = 17;
  controls.minPolarAngle = 0.35;
  controls.maxPolarAngle = Math.PI / 2 - 0.02;
  controls.autoRotate = CONFIG.rotacionAutomatica;
  controls.autoRotateSpeed = 0.6;

  // Post-procesado: brillo (bloom) para luces y estrella
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.8, 0.45, 1.0);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  // ---------------------- LUCES --------------------------------------
  scene.add(new THREE.HemisphereLight(0x9fb8ff, 0x1a2238, 0.6));

  const luna = new THREE.DirectionalLight(0xcfe0ff, 1.1);
  luna.position.set(6, 12, 8);
  luna.castShadow = true;
  luna.shadow.mapSize.set(MOVIL ? 1024 : 2048, MOVIL ? 1024 : 2048);
  luna.shadow.camera.left = -8;
  luna.shadow.camera.right = 8;
  luna.shadow.camera.top = 10;
  luna.shadow.camera.bottom = -4;
  luna.shadow.bias = -0.0005;
  scene.add(luna);

  const luzCalida = new THREE.PointLight(0xffb35c, 18, 12, 2);
  luzCalida.position.set(0, 3, 3.5);
  scene.add(luzCalida);

  // ---------------------- SUELO NEVADO -------------------------------
  {
    const geo = new THREE.CircleGeometry(16, 96);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i);
      const d = Math.hypot(x, y);
      // pequeños montículos de nieve, planos cerca del árbol
      const ruido = (Math.sin(x * 1.3) * Math.cos(y * 1.1) + Math.sin(x * 0.4 + y * 0.7)) * 0.08;
      pos.setZ(i, d > 3.2 ? ruido : 0);
    }
    geo.computeVertexNormals();
    const suelo = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0x9fb0cc, roughness: 0.95 }));
    suelo.rotation.x = -Math.PI / 2;
    suelo.receiveShadow = true;
    scene.add(suelo);
  }

  // ---------------------- ÁRBOL --------------------------------------
  const arbol = new THREE.Group();
  scene.add(arbol);

  // Tronco
  {
    const tronco = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.45, 1.3, 16),
      new THREE.MeshStandardMaterial({ color: 0x5b3a1e, roughness: 0.95 })
    );
    tronco.position.y = 0.65;
    tronco.castShadow = true;
    arbol.add(tronco);
  }

  // Capas de ramas (conos con vértices algo desordenados para un aspecto natural)
  const CAPAS = [];
  const N_CAPAS = 6;
  const materialRamas = new THREE.MeshStandardMaterial({ color: 0x0f4d26, roughness: 0.85, flatShading: true });
  for (let i = 0; i < N_CAPAS; i++) {
    const t = i / (N_CAPAS - 1);
    const radio = THREE.MathUtils.lerp(2.75, 0.85, t);
    const alto = THREE.MathUtils.lerp(2.1, 1.35, t);
    const base = 1.05 + i * 0.88;

    const geo = new THREE.ConeGeometry(radio, alto, 28, 4, true);
    const p = geo.attributes.position;
    for (let v = 0; v < p.count; v++) {
      const y = p.getY(v);
      if (y < alto / 2 - 0.01) {
        const k = 1 + (Math.random() - 0.5) * 0.12;
        p.setX(v, p.getX(v) * k);
        p.setZ(v, p.getZ(v) * k);
        p.setY(v, y + (Math.random() - 0.5) * 0.08);
      }
    }
    geo.computeVertexNormals();

    const capa = new THREE.Mesh(geo, materialRamas);
    capa.material.side = THREE.DoubleSide;
    capa.position.y = base + alto / 2;
    capa.rotation.y = i * 0.7;
    capa.castShadow = true;
    capa.receiveShadow = true;
    arbol.add(capa);
    CAPAS.push({ radio, alto, base });
  }
  const ALTURA_COPA = CAPAS[N_CAPAS - 1].base + CAPAS[N_CAPAS - 1].alto;

  // Radio "exterior" del árbol a una altura dada (envolvente de las capas)
  function radioArbol(y) {
    let r = 0;
    for (const c of CAPAS) {
      if (y >= c.base && y <= c.base + c.alto) {
        r = Math.max(r, c.radio * (1 - (y - c.base) / c.alto));
      }
    }
    return r;
  }

  // ---------------------- ESTRELLA -----------------------------------
  const estrella = new THREE.Group();
  {
    const forma = new THREE.Shape();
    const puntas = 5, rExt = 0.55, rInt = 0.23;
    for (let i = 0; i <= puntas * 2; i++) {
      const r = i % 2 === 0 ? rExt : rInt;
      const a = (i / (puntas * 2)) * Math.PI * 2 + Math.PI / 2;
      const x = Math.cos(a) * r, y = Math.sin(a) * r;
      i === 0 ? forma.moveTo(x, y) : forma.lineTo(x, y);
    }
    const geo = new THREE.ExtrudeGeometry(forma, {
      depth: 0.12, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.04, bevelSegments: 2,
    });
    geo.center();
    const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
      color: 0xffd54f, emissive: 0xffc400, emissiveIntensity: 2.2, metalness: 0.6, roughness: 0.3,
    }));
    estrella.add(mesh);
    const luzEstrella = new THREE.PointLight(0xffd27a, 6, 6, 2);
    estrella.add(luzEstrella);
    estrella.position.y = ALTURA_COPA + 0.25;
    scene.add(estrella);
  }

  // ---------------------- GUIRNALDA DE LUCES -------------------------
  const bombillas = [];
  let mallaLuces;
  {
    const puntos = [];
    const vueltas = 5.5;
    const N = 400;
    const y0 = 1.2, y1 = ALTURA_COPA - 0.35;
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      const y = THREE.MathUtils.lerp(y0, y1, t);
      const a = t * vueltas * Math.PI * 2;
      const r = radioArbol(y) * 0.88 + 0.06;
      puntos.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r));
    }
    const curva = new THREE.CatmullRomCurve3(puntos);
    const cable = new THREE.Mesh(
      new THREE.TubeGeometry(curva, 600, 0.018, 6, false),
      new THREE.MeshStandardMaterial({ color: 0x0b2a12, roughness: 0.6 })
    );
    arbol.add(cable);

    const NB = 110;
    const coloresLuz = [0xff4d4d, 0xffd54f, 0x4fc3f7, 0x81c784, 0xff8a65, 0xffffff];
    mallaLuces = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.07, 10, 8),
      new THREE.MeshBasicMaterial({ toneMapped: false }),
      NB
    );
    const m = new THREE.Matrix4();
    for (let i = 0; i < NB; i++) {
      const p = curva.getPointAt((i + 0.5) / NB);
      m.makeTranslation(p.x, p.y, p.z);
      mallaLuces.setMatrixAt(i, m);
      const color = new THREE.Color(coloresLuz[i % coloresLuz.length]);
      bombillas.push({ color, fase: Math.random() * Math.PI * 2, velocidad: 1.5 + Math.random() * 2.5 });
      mallaLuces.setColorAt(i, color);
    }
    arbol.add(mallaLuces);
  }

  // ---------------------- BOLAS DE LOS GRADOS ------------------------
  const bolas = [];         // meshes clicables
  const RADIO_BOLA = GRADOS.length > 30 ? 0.17 : 0.21;
  {
    // Repartimos las bolas por las capas en proporción a su tamaño
    // (la capa más alta no lleva bolas porque es muy pequeña).
    const capasUsables = CAPAS.slice(0, N_CAPAS - 1);
    const pesos = capasUsables.map(c => c.radio);
    const total = pesos.reduce((a, b) => a + b, 0);
    let reparto = pesos.map(p => Math.floor((p / total) * GRADOS.length));
    let resto = GRADOS.length - reparto.reduce((a, b) => a + b, 0);
    for (let i = 0; resto > 0; i = (i + 1) % reparto.length, resto--) reparto[i]++;

    const geoBola = new THREE.SphereGeometry(RADIO_BOLA, 40, 28);
    const geoTapa = new THREE.CylinderGeometry(RADIO_BOLA * 0.28, RADIO_BOLA * 0.28, RADIO_BOLA * 0.3, 12);
    const matTapa = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 1, roughness: 0.3 });
    const matHilo = new THREE.LineBasicMaterial({ color: 0xf2c14e, transparent: true, opacity: 0.7 });

    let indice = 0;
    capasUsables.forEach((capa, ci) => {
      const n = reparto[ci];
      for (let k = 0; k < n; k++) {
        const grado = GRADOS[indice];
        const angulo = (k / n) * Math.PI * 2 + ci * 0.9;
        // Altura: entre el borde de la capa y un poco más arriba, alternando
        const subida = (k % 2) * 0.35;
        const yBola = capa.base - 0.05 + subida;
        const rRama = capa.radio * (1 - (yBola + RADIO_BOLA - capa.base) / capa.alto);
        const r = Math.max(rRama, 0.4) * 0.97 + RADIO_BOLA * 0.6;

        const grupo = new THREE.Group();
        grupo.position.set(Math.cos(angulo) * r, yBola, Math.sin(angulo) * r);

        const color = new THREE.Color(CONFIG.coloresBolas[indice % CONFIG.coloresBolas.length]);
        const mat = new THREE.MeshPhysicalMaterial({
          color, metalness: 0.35, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.08,
          emissive: color, emissiveIntensity: 0.0,
        });
        const bola = new THREE.Mesh(geoBola, mat);
        bola.castShadow = true;
        bola.userData = { indice, grado, colorBase: color.clone() };
        grupo.add(bola);

        const tapa = new THREE.Mesh(geoTapa, matTapa);
        tapa.position.y = RADIO_BOLA * 0.98;
        grupo.add(tapa);

        // hilo hasta la rama
        const hilo = new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(0, RADIO_BOLA * 1.1, 0),
          new THREE.Vector3(-Math.cos(angulo) * 0.12, RADIO_BOLA + 0.32, -Math.sin(angulo) * 0.12),
        ]);
        grupo.add(new THREE.Line(hilo, matHilo));

        grupo.userData.fase = Math.random() * Math.PI * 2;
        arbol.add(grupo);
        bolas.push(bola);
        grado.bola = bola;
        indice++;
      }
    });
  }

  // ---------------------- BIRRETES (ambientación escolar) ------------
  const birretes = [];
  {
    const matNegro = new THREE.MeshStandardMaterial({ color: 0x15151a, roughness: 0.6 });
    const matBorla = new THREE.MeshStandardMaterial({ color: 0xf2c14e, metalness: 0.5, roughness: 0.4 });
    const crearBirrete = () => {
      const g = new THREE.Group();
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.12, 20), matNegro);
      const tabla = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.025, 0.42), matNegro);
      tabla.position.y = 0.07;
      tabla.rotation.y = Math.PI / 4;
      const boton = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), matBorla);
      boton.position.y = 0.09;
      const cordon = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.22, 6), matBorla);
      cordon.position.set(0.15, 0.0, 0);
      const borla = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.08, 8), matBorla);
      borla.position.set(0.15, -0.12, 0);
      g.add(base, tabla, boton, cordon, borla);
      g.traverse(o => { if (o.isMesh) o.castShadow = true; });
      return g;
    };
    const posiciones = [
      [1.7, 2.2, 0.4], [1.25, 3.9, 2.3], [0.95, 5.2, 4.4], [1.55, 3.2, 5.6], [0.75, 6.0, 1.2],
    ];
    for (const [rFactor, y, ang] of posiciones) {
      const b = crearBirrete();
      const r = Math.max(radioArbol(y), 0.5) * 0.95 + 0.12;
      b.position.set(Math.cos(ang) * r, y, Math.sin(ang) * r);
      b.rotation.set(0.25, -ang, 0.2);
      arbol.add(b);
      birretes.push(b);
    }
  }

  // ---------------------- MUÑECO DE NIEVE GRADUADO -------------------
  // Un muñeco de nieve con birrete, bufanda y diploma que saluda junto al árbol
  const muneco = new THREE.Group();
  const brazoMuneco = new THREE.Group();
  {
    const nieveMat = new THREE.MeshStandardMaterial({ color: 0xf4f8ff, roughness: 0.85 });
    const negro = new THREE.MeshStandardMaterial({ color: 0x15151a, roughness: 0.6 });
    const esfera = (r, y) => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(r, 28, 20), nieveMat);
      m.position.y = y; m.castShadow = true; m.receiveShadow = true;
      return m;
    };
    muneco.add(esfera(0.62, 0.55), esfera(0.46, 1.38), esfera(0.34, 2.0));
    // ojos, nariz de zanahoria y botones
    for (const sx of [-0.12, 0.12]) {
      const ojo = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 8), negro);
      ojo.position.set(sx, 2.06, 0.3); muneco.add(ojo);
    }
    const nariz = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.3, 10),
      new THREE.MeshStandardMaterial({ color: 0xe65100, roughness: 0.6 }));
    nariz.rotation.x = Math.PI / 2; nariz.position.set(0, 1.98, 0.42); muneco.add(nariz);
    for (const y of [1.5, 1.28, 1.06]) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), negro);
      b.position.set(0, y, 0.44 - (y - 1.06) * 0.12); muneco.add(b);
    }
    // bufanda roja
    const bufanda = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.07, 10, 28),
      new THREE.MeshStandardMaterial({ color: 0xc8102e, roughness: 0.8 }));
    bufanda.rotation.x = Math.PI / 2; bufanda.position.y = 1.76; muneco.add(bufanda);
    const colaBufanda = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.38, 0.05),
      new THREE.MeshStandardMaterial({ color: 0xc8102e, roughness: 0.8 }));
    colaBufanda.position.set(0.2, 1.55, 0.27); colaBufanda.rotation.z = 0.12; muneco.add(colaBufanda);
    // birrete
    const mDorado = new THREE.MeshStandardMaterial({ color: 0xf2c14e, metalness: 0.5, roughness: 0.4 });
    const bir = new THREE.Group();
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.16, 20), negro);
    const tabla = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.03, 0.62), negro);
    tabla.position.y = 0.1; tabla.rotation.y = Math.PI / 4;
    const borla = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.1, 8), mDorado);
    borla.position.set(0.22, -0.02, 0.1);
    const cordon = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.22, 6), mDorado);
    cordon.position.set(0.22, 0.1, 0.1);
    bir.add(base, tabla, cordon, borla);
    bir.position.set(0, 2.27, 0); bir.rotation.z = 0.1;
    bir.traverse(o => { if (o.isMesh) o.castShadow = true; });
    muneco.add(bir);
    // brazo izquierdo (ramita) fijo y brazo derecho que saluda
    const ramaMat = new THREE.MeshStandardMaterial({ color: 0x5a3a1e, roughness: 0.9 });
    const rama = () => new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.03, 0.7, 6), ramaMat);
    const izq = rama(); izq.position.set(-0.62, 1.45, 0); izq.rotation.z = 1.0; muneco.add(izq);
    const der = rama(); der.position.set(0.35, 0, 0); der.rotation.z = Math.PI / 2;
    brazoMuneco.position.set(0.4, 1.42, 0);
    brazoMuneco.add(der);
    // diploma enrollado en la mano
    const diploma = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.3, 12),
      new THREE.MeshStandardMaterial({ color: 0xfff4d6, roughness: 0.7 }));
    diploma.position.set(0.72, 0, 0);
    const lazoD = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.012, 6, 14), new THREE.MeshStandardMaterial({ color: 0xc8102e }));
    lazoD.position.set(0.72, 0, 0); lazoD.rotation.x = Math.PI / 2;
    brazoMuneco.add(diploma, lazoD);
    muneco.add(brazoMuneco);
    // cartel con el nombre del muñeco
    {
      const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128;
      const c = cv.getContext('2d');
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = '700 72px Georgia, serif';
      c.shadowColor = 'rgba(0,0,0,.8)'; c.shadowBlur = 8; c.fillStyle = '#fff';
      c.fillText('Susi', 256, 64);
      const et = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false }));
      et.scale.set(2.2, 0.55, 1); et.position.set(0, 3.0, 0);
      muneco.add(et);
    }
    muneco.position.set(-1.7, 0, 5.2);
    muneco.rotation.y = 0.5;
    muneco.scale.setScalar(0.95);
    scene.add(muneco);
  }

  // ---------------------- ESTUDIANTES ESQUIANDO ----------------------
  // Un grupo de estudiantes de FP que pasan esquiando alrededor del árbol
  const esquiadores = [];
  {
    const piel = [0xf1c9a5, 0xd9a273, 0xb87a4b];
    const crear = (colorAbrigo, colorGorro, colorPiel) => {
      const g = new THREE.Group();
      const cuerpo = new THREE.Group(); // se inclina hacia delante
      const mAbrigo = new THREE.MeshStandardMaterial({ color: colorAbrigo, roughness: 0.7 });
      const mGorro = new THREE.MeshStandardMaterial({ color: colorGorro, roughness: 0.8 });
      const mNegro = new THREE.MeshStandardMaterial({ color: 0x20232b, roughness: 0.6 });
      const mEsqui = new THREE.MeshStandardMaterial({ color: 0xe53935, roughness: 0.4, metalness: 0.2 });
      for (const sx of [-0.14, 0.14]) {
        const esqui = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.03, 1.5), mEsqui);
        esqui.position.set(sx, 0.02, 0.15); esqui.castShadow = true; g.add(esqui);
      }
      const piernas = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.17, 0.55, 12), mNegro);
      piernas.position.y = 0.32; cuerpo.add(piernas);
      const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.26, 0.6, 14), mAbrigo);
      torso.position.y = 0.88; cuerpo.add(torso);
      const cabeza = new THREE.Mesh(new THREE.SphereGeometry(0.19, 16, 12), new THREE.MeshStandardMaterial({ color: colorPiel, roughness: 0.7 }));
      cabeza.position.y = 1.4; cuerpo.add(cabeza);
      const gorro = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), mGorro);
      gorro.position.y = 1.45; cuerpo.add(gorro);
      const pompon = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), new THREE.MeshStandardMaterial({ color: 0xffffff }));
      pompon.position.y = 1.66; cuerpo.add(pompon);
      const bufanda = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.05, 8, 18), mGorro);
      bufanda.rotation.x = Math.PI / 2; bufanda.position.y = 1.22; cuerpo.add(bufanda);
      const gafas = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.07, 0.05), new THREE.MeshStandardMaterial({ color: 0x1e88e5, metalness: 0.6, roughness: 0.2 }));
      gafas.position.set(0, 1.42, 0.17); cuerpo.add(gafas);
      // brazos con bastones
      const bastones = [];
      for (const sx of [-1, 1]) {
        const brazo = new THREE.Group();
        brazo.position.set(sx * 0.3, 1.08, 0);
        const b = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.5, 8), mAbrigo);
        b.position.y = -0.2; b.rotation.z = sx * 0.15;
        const baston = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.3, 6), mNegro);
        baston.position.set(sx * 0.1, -0.5, 0.15); baston.rotation.x = -0.5;
        brazo.add(b, baston);
        cuerpo.add(brazo);
        bastones.push(brazo);
      }
      cuerpo.rotation.x = 0.18;
      cuerpo.traverse(o => { if (o.isMesh) o.castShadow = true; });
      g.add(cuerpo);
      g.userData.cuerpo = cuerpo;
      g.userData.bastones = bastones;
      return g;
    };
    // Los jefes de estudio esquían alrededor del árbol; Curro (director) destaca
    const config = [
      { nombre: 'Jessi',  r: 7.4,  vel: 0.22,  fase: 0.5, abrigo: 0x1e88e5, gorro: 0xc8102e, piel: piel[0] },
      { nombre: 'Sole',   r: 8.5,  vel: -0.18, fase: 2.4, abrigo: 0xe65100, gorro: 0xf2c14e, piel: piel[1] },
      { nombre: 'Alberto', r: 9.6, vel: 0.15,  fase: 4.3, abrigo: 0x8e24aa, gorro: 0xffffff, piel: piel[2] },
      { nombre: 'Julio',  r: 8.0,  vel: -0.2,  fase: 5.6, abrigo: 0x00897b, gorro: 0xd81b60, piel: piel[0] },
      { nombre: 'Dessi',  r: 10.2, vel: -0.14, fase: 1.3, abrigo: 0xd81b60, gorro: 0x1e88e5, piel: piel[1] },
      { nombre: 'Curro',  r: 9.0,  vel: 0.17,  fase: 3.2, abrigo: 0xb71c1c, gorro: 0xf2c14e, piel: piel[0], director: true },
    ];
    const etiqueta = (texto, director) => {
      const cv = document.createElement('canvas');
      cv.width = 512; cv.height = director ? 192 : 128;
      const c = cv.getContext('2d');
      c.textAlign = 'center'; c.textBaseline = 'middle';
      if (director) {
        c.font = '700 38px Georgia, serif'; c.fillStyle = '#ffe9a8';
        c.fillText('★ DIRECTOR ★', 256, 40);
        c.font = '700 84px Georgia, serif';
        c.shadowColor = 'rgba(242,193,78,.95)'; c.shadowBlur = 24; c.fillStyle = '#f2c14e';
        c.fillText(texto, 256, 125);
      } else {
        c.font = '700 64px "Segoe UI", system-ui, sans-serif';
        c.shadowColor = 'rgba(0,0,0,.8)'; c.shadowBlur = 8; c.fillStyle = '#fff';
        c.fillText(texto, 256, 64);
      }
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false }));
      sp.scale.set(director ? 3.0 : 2.1, director ? 1.12 : 0.52, 1);
      return sp;
    };
    for (const c of config) {
      const e = crear(c.abrigo, c.gorro, c.piel);
      const et = etiqueta(c.nombre, c.director);
      if (c.director) {
        e.scale.setScalar(1.3);
        // corona dorada
        const mOro = new THREE.MeshStandardMaterial({ color: 0xf2c14e, metalness: 0.7, roughness: 0.3, emissive: 0x6b4a00, emissiveIntensity: 0.6 });
        const corona = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.15, 0.16, 5, 1, true), mOro);
        corona.material.side = THREE.DoubleSide;
        corona.position.y = 1.78; e.userData.cuerpo.add(corona);
        const luz = new THREE.PointLight(0xffd36b, 1.6, 4.5); luz.position.y = 1.2; e.add(luz);
        et.position.y = 2.75;
      } else {
        et.position.y = 2.3;
      }
      e.add(et);
      e.userData.cfg = c;
      scene.add(e);
      esquiadores.push(e);
    }
  }
  function actualizarEsquiadores(t) {
    for (const e of esquiadores) {
      const c = e.userData.cfg;
      const a = c.fase + t * c.vel;
      const sentido = Math.sign(c.vel);
      e.position.set(Math.cos(a) * c.r, 0.05 + Math.abs(Math.sin(t * 2.2 + c.fase)) * 0.04, Math.sin(a) * c.r);
      const tx = -Math.sin(a) * sentido, tz = Math.cos(a) * sentido;
      e.rotation.y = Math.atan2(tx, tz);
      e.userData.cuerpo.rotation.z = Math.sin(t * 2.2 + c.fase) * 0.06;
      e.userData.bastones.forEach((b, i) => { b.rotation.x = Math.sin(t * 2.2 + c.fase + i * Math.PI) * 0.5; });
    }
  }

  // ---------------------- ESTRELLAS FUGACES --------------------------
  // Siempre cruzan de cara a la cámara, de vez en cuando, por el cielo
  const fugaces = [];
  {
    const cv = document.createElement('canvas');
    cv.width = 256; cv.height = 16;
    const c = cv.getContext('2d');
    const gr = c.createLinearGradient(0, 0, 256, 0);
    gr.addColorStop(0, 'rgba(255,255,255,0)');
    gr.addColorStop(0.8, 'rgba(255,240,200,0.85)');
    gr.addColorStop(1, 'rgba(255,255,255,1)');
    c.fillStyle = gr;
    c.beginPath(); c.ellipse(128, 8, 128, 4, 0, 0, Math.PI * 2); c.fill();
    const tex = new THREE.CanvasTexture(cv);
    for (let i = 0; i < 3; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({
        map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0,
      }));
      sp.scale.set(2.6, 0.16, 1);
      sp.userData = { activa: false, espera: 1.5 + i * 2.5 + Math.random() * 3, t: 0, dur: 1, u: 0, v: 0, du: 0, dv: 0 };
      scene.add(sp);
      fugaces.push(sp);
    }
  }
  const _camFwd = new THREE.Vector3(), _camRight = new THREE.Vector3(), _camUp = new THREE.Vector3();
  function actualizarFugaces(dt) {
    camera.getWorldDirection(_camFwd);
    _camRight.crossVectors(_camFwd, camera.up).normalize();
    _camUp.crossVectors(_camRight, _camFwd).normalize();
    for (const sp of fugaces) {
      const d = sp.userData;
      if (!d.activa) {
        d.espera -= dt;
        if (d.espera <= 0) {
          d.activa = true; d.t = 0; d.dur = 0.9 + Math.random() * 0.5;
          d.u = (Math.random() - 0.1) * 14; d.v = 4 + Math.random() * 4;
          d.du = -(8 + Math.random() * 4); d.dv = -(2.5 + Math.random() * 2);
          sp.material.rotation = Math.atan2(d.dv, d.du) + Math.PI;
        }
        continue;
      }
      d.t += dt;
      const k = d.t / d.dur;
      if (k >= 1) { d.activa = false; d.espera = 3 + Math.random() * 6; sp.material.opacity = 0; continue; }
      sp.material.opacity = Math.sin(k * Math.PI);
      sp.position.copy(camera.position)
        .addScaledVector(_camFwd, 22)
        .addScaledVector(_camRight, d.u + d.du * k)
        .addScaledVector(_camUp, d.v + d.dv * k);
    }
  }

  // ---------------------- REGALOS Y LIBROS ---------------------------
  {
    const crearRegalo = (ancho, alto, fondo, colorCaja, colorCinta) => {
      const g = new THREE.Group();
      const caja = new THREE.Mesh(
        new THREE.BoxGeometry(ancho, alto, fondo),
        new THREE.MeshStandardMaterial({ color: colorCaja, roughness: 0.5 })
      );
      caja.position.y = alto / 2;
      const matCinta = new THREE.MeshStandardMaterial({ color: colorCinta, metalness: 0.4, roughness: 0.35 });
      const c1 = new THREE.Mesh(new THREE.BoxGeometry(ancho + 0.01, alto + 0.01, fondo * 0.15), matCinta);
      const c2 = new THREE.Mesh(new THREE.BoxGeometry(ancho * 0.15, alto + 0.01, fondo + 0.01), matCinta);
      c1.position.y = c2.position.y = alto / 2;
      const lazo1 = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.03, 8, 16), matCinta);
      const lazo2 = lazo1.clone();
      lazo1.position.set(-0.07, alto + 0.07, 0); lazo1.rotation.set(0, 0, Math.PI / 3);
      lazo2.position.set(0.07, alto + 0.07, 0);  lazo2.rotation.set(0, 0, -Math.PI / 3);
      g.add(caja, c1, c2, lazo1, lazo2);
      g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      return g;
    };
    const regalos = [
      [0.8, 0.6, 0.7, 0xc8102e, 0xf2c14e, 2.4, 0.5],
      [0.6, 0.45, 0.6, 0x1e88e5, 0xffffff, 2.2, 1.4],
      [0.7, 0.7, 0.7, 0x2e7d32, 0xc8102e, 2.6, 3.6],
      [0.5, 0.4, 0.5, 0xf2c14e, 0xc8102e, 2.0, 4.6],
      [0.9, 0.5, 0.6, 0x8e24aa, 0xf2c14e, 2.5, 5.5],
    ];
    for (const [w, h, d, cc, cl, r, a] of regalos) {
      const g = crearRegalo(w, h, d, cc, cl);
      g.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
      g.rotation.y = a * 1.7;
      scene.add(g);
    }

    // Pila de libros (¡es una escuela!)
    const coloresLibros = [0x8b1e1e, 0x1f4e79, 0x2f6b3a, 0x6b4f1f];
    const pila = new THREE.Group();
    let y = 0;
    coloresLibros.forEach((c, i) => {
      const alto = 0.14 + (i % 2) * 0.03;
      const libro = new THREE.Group();
      const tapas = new THREE.Mesh(
        new THREE.BoxGeometry(0.75 - i * 0.05, alto, 0.52 - i * 0.03),
        new THREE.MeshStandardMaterial({ color: c, roughness: 0.7 })
      );
      const paginas = new THREE.Mesh(
        new THREE.BoxGeometry(0.72 - i * 0.05, alto * 0.75, 0.5 - i * 0.03),
        new THREE.MeshStandardMaterial({ color: 0xfaf3e0, roughness: 0.9 })
      );
      paginas.position.x = 0.02;
      libro.add(tapas, paginas);
      libro.position.y = y + alto / 2;
      libro.rotation.y = (i - 1.5) * 0.25;
      libro.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      pila.add(libro);
      y += alto;
    });
    // Manzana encima de los libros
    const manzana = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 20, 16),
      new THREE.MeshStandardMaterial({ color: 0xb71c1c, roughness: 0.35 })
    );
    manzana.scale.y = 0.9;
    manzana.position.y = y + 0.1;
    manzana.castShadow = true;
    pila.add(manzana);
    pila.position.set(Math.cos(2.9) * 1.6 + 1.2, 0, Math.sin(2.9) * 1.6 + 1.6);
    scene.add(pila);
  }

  // ---------------------- NIEVE CAYENDO ------------------------------
  let nieve;
  {
    const N = MOVIL ? 600 : 1500;
    const pos = new Float32Array(N * 3);
    const vel = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 30;
      pos[i * 3 + 1] = Math.random() * 16;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 30;
      vel[i] = 0.4 + Math.random() * 0.8;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    // textura de copo redondo dibujada en un canvas
    const cv = document.createElement('canvas');
    cv.width = cv.height = 64;
    const ctx = cv.getContext('2d');
    const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.4, 'rgba(255,255,255,0.8)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
    nieve = new THREE.Points(geo, new THREE.PointsMaterial({
      size: 0.12, map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false,
    }));
    nieve.userData.vel = vel;
    scene.add(nieve);
  }

  // ---------------------- FOTOS COMO TEXTURAS ------------------------
  // Se reducen a 512 px para no gastar memoria de la tarjeta gráfica.
  // (Abriendo index.html con doble clic el navegador no deja usar fotos
  //  locales como textura WebGL; en GitHub Pages o un servidor sí.)
  const puedeTexturas = location.protocol !== 'file:';
  function cargarTextura(g) {
    return new Promise(resolve => {
      if (!g.foto || g.demo || !puedeTexturas) return resolve(null);
      const img = new Image();
      img.onload = () => {
        const k = Math.min(1, (MOVIL ? 384 : 512) / Math.max(img.width, img.height));
        const cv = document.createElement('canvas');
        cv.width = Math.round(img.width * k);
        cv.height = Math.round(img.height * k);
        cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
        const tex = new THREE.CanvasTexture(cv);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = 4;
        g.textura = tex;
        g.aspecto = cv.width / cv.height;
        resolve(tex);
      };
      img.onerror = () => resolve(null);
      img.src = g.foto;
    });
  }

  // ---------------------- MOSAICO DE FOTOS CAYENDO -------------------
  const fotosCayendo = [];
  const geoPlano = new THREE.PlaneGeometry(1, 1);
  const matMarco = new THREE.MeshBasicMaterial({ color: 0xf4f1ea, side: THREE.DoubleSide });

  function colocarFotoArriba(f, alAzar) {
    const ang = Math.random() * Math.PI * 2;
    const r = 20 + Math.random() * 8;
    f.position.set(Math.cos(ang) * r, alAzar ? Math.random() * 24 - 3 : 21 + Math.random() * 4, Math.sin(ang) * r);
  }

  function crearFotoCayendo(g) {
    const f = new THREE.Group();
    const ancho = 2.4 + Math.random() * 1.4;
    const alto = ancho / g.aspecto;
    // marco tipo polaroid (más ancho por abajo)
    const marco = new THREE.Mesh(geoPlano, matMarco);
    marco.scale.set(ancho + 0.2, alto + 0.45, 1);
    marco.position.set(0, -0.12, -0.01);
    const foto = new THREE.Mesh(geoPlano, new THREE.MeshBasicMaterial({ map: g.textura }));
    foto.scale.set(ancho, alto, 1);
    f.add(marco, foto);
    f.userData = {
      vel: 0.35 + Math.random() * 0.45,
      fase: Math.random() * Math.PI * 2,
      giro: 0.15 + Math.random() * 0.25,
    };
    colocarFotoArriba(f, true);
    scene.add(f);
    fotosCayendo.push(f);
  }

  Promise.all(GRADOS.map(cargarTextura)).then(() => {
    const conFoto = GRADOS.filter(g => g.textura);
    if (!conFoto.length) return;
    // Al menos ~30 fotos en el cielo, repitiendo si hay pocos grados
    const total = MOVIL ? 18 : Math.min(48, Math.max(30, conFoto.length * 2));
    for (let i = 0; i < total; i++) crearFotoCayendo(conFoto[i % conFoto.length]);
  });

  // ---------------------- MINI-ANIMACIONES (tweens) ------------------
  const tweens = [];
  let velocidadAnimaciones = 1;
  function tween(dur, update, alTerminar) {
    const tw = { dur, t: 0, update, alTerminar };
    tweens.push(tw);
    return tw;
  }
  const easeOutBack = k => 1 + 2.2 * Math.pow(k - 1, 3) + 1.2 * Math.pow(k - 1, 2);
  const easeInOut = k => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);

  // ---------------------- BOLA QUE SE ABRE ---------------------------
  // Se sustituye la bola por dos semiesferas con bisagra por detrás:
  // la de arriba se levanta, la de abajo baja y sale la foto volando.
  let apertura = null;
  let animando = false;
  const ANGULO_ABIERTA = 1.9;

  function crearApertura(bola) {
    const R = RADIO_BOLA * Math.max(bola.scale.x, 1);
    const centro = bola.getWorldPosition(new THREE.Vector3());
    const grupo = new THREE.Group();
    grupo.position.copy(centro);
    grupo.lookAt(camera.position); // la "boca" mira a la cámara
    scene.add(grupo);

    const matExt = bola.material.clone();
    matExt.emissiveIntensity = 0.3;
    const matInt = new THREE.MeshStandardMaterial({
      color: 0xffe08a, emissive: 0xffc400, emissiveIntensity: 0.8,
      metalness: 0.4, roughness: 0.3, side: THREE.BackSide,
    });

    const crearMitad = superior => {
      const pivote = new THREE.Group();
      pivote.position.set(0, 0, -R); // bisagra en la parte de atrás
      const geo = new THREE.SphereGeometry(R, 40, 16, 0, Math.PI * 2,
        superior ? 0 : Math.PI / 2, Math.PI / 2);
      const ext = new THREE.Mesh(geo, matExt);
      const int = new THREE.Mesh(geo, matInt);
      ext.position.z = int.position.z = R;
      pivote.add(ext, int);
      grupo.add(pivote);
      return pivote;
    };
    const arriba = crearMitad(true);
    const abajo = crearMitad(false);

    const luz = new THREE.PointLight(0xffd27a, 0, 3, 2);
    grupo.add(luz);

    bola.parent.visible = false;
    return { bola, grupo, arriba, abajo, luz, matExt, matInt, R, foto: null };
  }

  function fijarApertura(a, k) {
    a.arriba.rotation.x = -ANGULO_ABIERTA * k;
    a.abajo.rotation.x = ANGULO_ABIERTA * k;
    a.luz.intensity = 4 * Math.max(0, k);
    a.grupo.scale.setScalar(1 + 0.7 * Math.max(0, k)); // crece un poco al abrirse
  }

  function quitarApertura() {
    if (!apertura) return;
    const a = apertura;
    a.bola.parent.visible = true;
    scene.remove(a.grupo);
    a.arriba.children[0].geometry.dispose();
    a.abajo.children[0].geometry.dispose();
    a.matExt.dispose();
    a.matInt.dispose();
    if (a.foto) { scene.remove(a.foto); a.foto.material.dispose(); }
    apertura = null;
  }

  // Click en una bola: se abre, sale la foto hacia la cámara y luego la tarjeta
  function abrirBolaAnimada(indice) {
    const g = GRADOS[indice];
    quitarApertura();
    animando = true;
    controls.enabled = false;
    controls.autoRotate = false;
    etiqueta.classList.remove('visible');
    bolaHover = null;
    const a = apertura = crearApertura(g.bola);

    tween(0.6, k => fijarApertura(a, easeOutBack(k)));

    if (g.textura) {
      // La tarjeta se rellena (invisible) para saber dónde quedará su foto:
      // la foto 3D vuela exactamente hasta ese sitio y ahí la tarjeta aparece
      // alrededor, así la imagen nunca se ve dos veces.
      rellenarModal(indice);
      modal.classList.add('preparando');
      const listo = modalFoto.decode().catch(() => {});

      const foto = new THREE.Mesh(geoPlano, new THREE.MeshBasicMaterial({
        map: g.textura, transparent: true, side: THREE.DoubleSide, depthTest: false, toneMapped: false,
      }));
      foto.renderOrder = 10;
      foto.visible = false;
      a.foto = foto;
      scene.add(foto);

      const centro = a.grupo.position.clone();
      const haciaCamara = camera.position.clone().sub(centro).normalize();
      const asomado = centro.clone().addScaledVector(haciaCamara, a.R * 2.5).add(new THREE.Vector3(0, a.R * 1.5, 0));
      const hAsomado = a.R * 3;
      const colocar = (pos, h) => {
        foto.position.copy(pos);
        foto.scale.set(h * g.aspecto, h, 1);
        foto.quaternion.copy(camera.quaternion);
      };

      // 1) mientras la bola se abre, la foto asoma desde dentro
      tween(0.2, () => {}, () => {
        foto.visible = true;
        tween(0.45, k => {
          const e = easeOutBack(k);
          colocar(new THREE.Vector3().lerpVectors(centro, asomado, e), Math.max(0.001, hAsomado * e));
        }, () => {
          // 2) vuela hasta el sitio exacto de la foto de la tarjeta
          listo.then(() => {
            const destino = rectAMundo(rectContenidoImg(modalFoto), 3);
            const hFinal = destino.h;
            tween(0.75, k => {
              const e = easeInOut(k);
              colocar(new THREE.Vector3().lerpVectors(asomado, destino.pos, e),
                THREE.MathUtils.lerp(hAsomado, hFinal, e));
              foto.scale.x = THREE.MathUtils.lerp(hAsomado * g.aspecto, destino.w, e);
            }, () => {
              // 3) la tarjeta aparece alrededor de la foto
              ensenarModal();
              tween(0.4, () => {}, () => {
                scene.remove(foto);
                foto.material.dispose();
                a.foto = null;
                modal.classList.remove('preparando');
                animando = false;
              });
            });
          });
        });
      });
    } else {
      // sin textura (p. ej. abierto con doble clic): solo se abre y sale la tarjeta
      tween(0.7, () => {}, () => { mostrarModal(indice); animando = false; });
    }
  }

  function cerrarBolaAnimada() {
    if (!apertura) return;
    const a = apertura;
    tween(0.4, k => fijarApertura(a, 1 - easeInOut(k)), () => {
      if (apertura === a) quitarApertura();
    });
  }

  // Al navegar con Anterior/Siguiente: la nueva bola aparece ya abierta
  function abrirBolaInstantanea(indice) {
    quitarApertura();
    apertura = crearApertura(GRADOS[indice].bola);
    fijarApertura(apertura, 1);
  }

  // ---------------------- INTERACCIÓN --------------------------------
  const raycaster = new THREE.Raycaster();
  const puntero = new THREE.Vector2();
  const etiqueta = document.getElementById('etiqueta');
  let bolaHover = null;
  let bolaActiva = null;
  let inicioClic = null;

  function bolaBajoPuntero(ev) {
    const rect = renderer.domElement.getBoundingClientRect();
    puntero.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
    puntero.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(puntero, camera);
    const hit = raycaster.intersectObjects(bolas, false)[0];
    return hit ? hit.object : null;
  }

  renderer.domElement.addEventListener('pointermove', ev => {
    if (modalAbierto() || animando) return;
    const bola = bolaBajoPuntero(ev);
    bolaHover = bola;
    renderer.domElement.style.cursor = bola ? 'pointer' : 'grab';
    controls.autoRotate = CONFIG.rotacionAutomatica && !bola;
    if (bola) {
      etiqueta.textContent = bola.userData.grado.nombre;
      etiqueta.style.left = ev.clientX + 'px';
      etiqueta.style.top = ev.clientY + 'px';
      etiqueta.classList.add('visible');
    } else {
      etiqueta.classList.remove('visible');
    }
  });

  renderer.domElement.addEventListener('pointerdown', ev => {
    inicioClic = { x: ev.clientX, y: ev.clientY };
  });
  renderer.domElement.addEventListener('pointerup', ev => {
    if (!inicioClic) return;
    const movido = Math.hypot(ev.clientX - inicioClic.x, ev.clientY - inicioClic.y);
    inicioClic = null;
    if (movido > 6 || animando || modalAbierto()) return; // arrastre para girar, no un clic
    const bola = bolaBajoPuntero(ev);
    if (bola) abrirBolaAnimada(bola.userData.indice);
  });

  // ---------------------- VENTANA (MODAL) ----------------------------
  const modal = document.getElementById('modal');
  const modalNombre = document.getElementById('modal-nombre');
  const modalTipo = document.getElementById('modal-tipo');
  const modalFoto = document.getElementById('modal-foto');
  const marcoFoto = modalFoto.parentElement;
  const modalPosicion = document.getElementById('modal-posicion');
  let indiceActual = -1;

  function modalAbierto() { return !modal.classList.contains('oculto'); }

  // Pasar a otro grado desde la tarjeta
  function irAGrado(i) {
    if (animando || !GRADOS.length) return;
    const n = (i + GRADOS.length) % GRADOS.length;
    abrirBolaInstantanea(n);
    mostrarModal(n);
  }

  // Rectángulo en pantalla de la imagen visible dentro de <img> (object-fit: contain)
  function rectContenidoImg(img) {
    const r = img.getBoundingClientRect();
    const nw = img.naturalWidth, nh = img.naturalHeight;
    if (!nw || !nh) return r;
    const k = Math.min(r.width / nw, r.height / nh);
    const w = nw * k, h = nh * k;
    return { left: r.left + (r.width - w) / 2, top: r.top + (r.height - h) / 2, width: w, height: h };
  }

  // Convierte un rectángulo de la pantalla en posición/tamaño 3D a "dist" de la cámara
  function rectAMundo(rect, dist) {
    const H = 2 * dist * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const W = H * camera.aspect;
    const cx = ((rect.left + rect.width / 2) / window.innerWidth) * 2 - 1;
    const cy = -(((rect.top + rect.height / 2) / window.innerHeight) * 2 - 1);
    const pos = new THREE.Vector3((cx * W) / 2, (cy * H) / 2, -dist).applyMatrix4(camera.matrixWorld);
    return { pos, w: (rect.width / window.innerWidth) * W, h: (rect.height / window.innerHeight) * H };
  }

  function mostrarModal(i) {
    rellenarModal(i);
    ensenarModal();
  }

  function rellenarModal(i) {
    if (!GRADOS.length) return;
    indiceActual = (i + GRADOS.length) % GRADOS.length;
    const g = GRADOS[indiceActual];
    modalNombre.textContent = g.nombre;
    modalTipo.textContent = g.tipo || '';
    modalTipo.classList.toggle('superior', /superior/i.test(g.tipo || ''));
    modalPosicion.textContent = `${indiceActual + 1} / ${GRADOS.length}`;

    marcoFoto.classList.remove('vacio');
    if (g.foto) {
      modalFoto.alt = `Foto de grupo de ${g.nombre}`;
      modalFoto.onerror = () => marcoFoto.classList.add('vacio');
      modalFoto.src = g.foto;
    } else {
      modalFoto.removeAttribute('src');
      marcoFoto.classList.add('vacio');
    }

    bolaActiva = g.bola;
  }

  function ensenarModal() {
    etiqueta.classList.remove('visible');
    controls.autoRotate = false;
    modal.classList.remove('oculto');
    modal.setAttribute('aria-hidden', 'false');
  }

  function cerrarModal() {
    if (animando) return;
    modal.classList.remove('preparando');
    modal.classList.add('oculto');
    modal.setAttribute('aria-hidden', 'true');
    bolaActiva = null;
    cerrarBolaAnimada();
    controls.enabled = true;
    controls.autoRotate = CONFIG.rotacionAutomatica;
  }

  modal.querySelectorAll('[data-cerrar]').forEach(el => el.addEventListener('click', cerrarModal));
  document.getElementById('btn-anterior').addEventListener('click', () => irAGrado(indiceActual - 1));
  document.getElementById('btn-siguiente').addEventListener('click', () => irAGrado(indiceActual + 1));
  window.addEventListener('keydown', ev => {
    if (!modalAbierto()) return;
    if (ev.key === 'Escape') cerrarModal();
    if (ev.key === 'ArrowLeft') irAGrado(indiceActual - 1);
    if (ev.key === 'ArrowRight') irAGrado(indiceActual + 1);
  });

  // ---------------------- REDIMENSIONAR ------------------------------
  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    composer.setSize(window.innerWidth, window.innerHeight);
  });
  ajustarCamaraMovil();
  function ajustarCamaraMovil() {
    if (window.innerWidth < window.innerHeight) { camera.position.set(0, 5, 21); controls.target.set(0, 3.9, 0); }
  }

  // ---------------------- BUCLE DE ANIMACIÓN -------------------------
  const reloj = new THREE.Clock();
  const tmpColor = new THREE.Color();

  function animar() {
    const dt = Math.min(reloj.getDelta(), 0.05);
    const t = reloj.elapsedTime;

    controls.update();

    // tweens de la apertura de bolas
    for (let i = tweens.length - 1; i >= 0; i--) {
      const tw = tweens[i];
      tw.t = Math.min(tw.t + dt * velocidadAnimaciones, tw.dur);
      tw.update(tw.t / tw.dur);
      if (tw.t >= tw.dur) {
        tweens.splice(i, 1);
        if (tw.alTerminar) tw.alTerminar();
      }
    }

    // fotos cayendo como nieve, siempre mirando al árbol
    for (const f of fotosCayendo) {
      const u = f.userData;
      f.position.y -= u.vel * dt;
      if (f.position.y < -4) colocarFotoArriba(f, false);
      f.lookAt(0, f.position.y, 0);
      f.rotateZ(Math.sin(t * u.giro * 2 + u.fase) * 0.25);
      f.rotateY(Math.sin(t * u.giro + u.fase) * 0.35);
    }

    // estrella
    estrella.rotation.y = t * 0.8;
    estrella.children[0].material.emissiveIntensity = 2 + Math.sin(t * 3) * 0.5;

    // luces que parpadean
    bombillas.forEach((b, i) => {
      const k = 0.35 + 0.65 * Math.max(0, Math.sin(t * b.velocidad + b.fase));
      tmpColor.copy(b.color).multiplyScalar(0.4 + k * 3.5);
      mallaLuces.setColorAt(i, tmpColor);
    });
    mallaLuces.instanceColor.needsUpdate = true;

    // bolas: balanceo suave, hover y pulso al abrir
    for (const bola of bolas) {
      const grupo = bola.parent;
      grupo.rotation.z = Math.sin(t * 1.2 + grupo.userData.fase) * 0.06;
      const objetivo = bola === bolaHover || bola === bolaActiva ? 1.25 : 1;
      let escala = THREE.MathUtils.lerp(bola.scale.x, objetivo, 0.15);
      if (bola.userData.pulso > 0) {
        bola.userData.pulso = Math.max(0, bola.userData.pulso - dt * 1.5);
        escala += Math.sin(bola.userData.pulso * Math.PI * 3) * 0.15 * bola.userData.pulso;
      }
      bola.scale.setScalar(escala);
      const brillo = bola === bolaHover || bola === bolaActiva ? 0.45 : 0.06 + 0.04 * Math.sin(t * 2 + grupo.userData.fase);
      bola.material.emissiveIntensity = THREE.MathUtils.lerp(bola.material.emissiveIntensity, brillo, 0.15);
    }

    // muñeco de nieve: saluda con el brazo y se balancea
    brazoMuneco.rotation.z = 0.7 + Math.sin(t * 3.2) * 0.35;
    muneco.rotation.z = Math.sin(t * 1.1) * 0.015;
    actualizarFugaces(dt);
    actualizarEsquiadores(t);

    // birretes que se balancean
    birretes.forEach((b, i) => { b.rotation.z = 0.2 + Math.sin(t * 1.4 + i) * 0.08; });

    // nieve
    const p = nieve.geometry.attributes.position;
    const vel = nieve.userData.vel;
    for (let i = 0; i < vel.length; i++) {
      let y = p.getY(i) - vel[i] * dt;
      let x = p.getX(i) + Math.sin(t * 0.6 + i) * 0.003;
      if (y < 0) y = 16;
      p.setXY(i, x, y);
    }
    p.needsUpdate = true;

    composer.render();
    requestAnimationFrame(animar);
  }
  animar();
  document.getElementById('cargando').classList.add('fuera');

  // Botón «Sorpresa»: abre una clase al azar
  const btnSorpresa = document.getElementById('btn-sorpresa');
  if (btnSorpresa) {
    btnSorpresa.addEventListener('click', () => {
      if (animando || modalAbierto() || !GRADOS.length) return;
      const candidatos = GRADOS.map((g, i) => i).filter(i => GRADOS[i].textura);
      const lista = candidatos.length ? candidatos : GRADOS.map((g, i) => i);
      abrirBolaAnimada(lista[Math.floor(Math.random() * lista.length)]);
    });
  }
  // En móvil se toca, no se hace clic
  if (window.matchMedia('(pointer: coarse)').matches) {
    const pista = document.getElementById('pista-texto');
    if (pista) pista.textContent = 'Toca una bola para descubrir cada grado';
  }

  // Para pruebas desde la consola: arbol.abrir(0)
  window.arbol = {
    abrir: i => !animando && !modalAbierto() && abrirBolaAnimada(i),
    velocidad: v => { velocidadAnimaciones = v; },
    grados: GRADOS,
  };
  window.dispatchEvent(new Event('arbol-listo'));

  // ---------------------- UTILIDADES ---------------------------------
  function prepararGrados(lista) {
    let datos = lista.map(g => (typeof g === 'string' ? { nombre: g } : { ...g }));
    if (!datos.length) {
      // Modo demostración mientras no haya fotos en la carpeta /fotos
      datos = [
        { nombre: 'GM Ejemplo de Grado Medio', demo: true },
        { nombre: 'GS Ejemplo de Grado Superior', demo: true },
        { nombre: 'Añade fotos a la carpeta "fotos"', demo: true },
      ];
    }
    return datos.map(g => {
      // Prefijos admitidos en el nombre del archivo: "GM ", "GS ", "CFGM ", "CFGS "
      const m = g.nombre.match(/^\s*(CF)?G([MS])\s*[-_.:]?\s+(.*)$/i);
      if (m && !g.tipo) {
        g.tipo = m[2].toUpperCase() === 'M' ? 'Grado Medio' : 'Grado Superior';
        g.nombre = m[3].trim();
      }
      return g;
    });
  }
})().catch(err => {
  console.error(err);
  const c = document.getElementById('cargando');
  c.innerHTML = '<p>No se ha podido cargar el árbol 3D.<br>Comprueba la conexión a internet (three.js se carga desde la red).</p>';
});
