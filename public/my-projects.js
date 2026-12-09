(function () {
  // ---------------------------------------------------------------------
  // Add new projects here. Each one just needs: id, title, description,
  // an optional "tech" list, an optional "links" list ({label, url}), and
  // either "video" (a looping muted background clip, with an optional
  // "poster" still), "image" (a real screenshot path), or "gradient" (a CSS
  // background, used as a placeholder until real media is added). An
  // optional "logo" (a small icon path) is shown as a badge over the media.
  // "affiliation" is an optional institution line shown under the modal
  // title, "role" is an optional line describing your part in the work, and
  // "category" ("edgeshore", "isr" or "personal") drives the All / Edge Shore /
  // ISR-Coimbra / Home Project filter above the grid. Optional "videoFit:
  // 'contain'" (with "videoBackground") shows the whole clip in the modal
  // instead of cropping it, for portrait videos. Optional "cardVideo"/"cardImage"/
  // "cardPoster" override the grid card's media only, so the card can show
  // something different (e.g. an animated preview) from the modal, which
  // always falls back to "video"/"image"/"gradient". Optional
  // "descriptionHtml" (raw HTML, e.g. multiple <p> and a <a> link) replaces
  // plain "description" in the modal when a richer write-up is needed.
  // Optional "graph" shows an interactive diagram instead of the modal media
  // (only 't802-workflow' exists: t802-graph.js, the T-802 app's RAG workflow;
  // clicking a node explains it) and widens the popup.
  // The grid and the popup are both built from this array automatically.
  // ---------------------------------------------------------------------
  var PROJECTS = [
    {
      id: 'max-studio',
      title: 'MAX Studio & MAX Agent',
      category: 'edgeshore',
      shortDescription: 'A local benchmarking studio and supervised research agent for a private, on-device business AI.',
      affiliation: 'Edge Shore Consultant',
      descriptionHtml: '<p><strong>MAX Studio</strong> is a local benchmarking workspace built at Edge Shore Consultant for <strong>Edge AI</strong>, a private business agent that runs entirely on one machine and answers questions from a company\'s own documents. It compares language models, quantizations, document search and chunking strategies, rerankers and agent workflows on the target device, scoring accuracy together with speed and memory, so every design choice is backed by measurements rather than intuition.</p>' +
        '<p><strong>MAX Agent</strong> is a supervised research and benchmarking agent inside MAX Studio. It searches arXiv, the ACL Anthology, GitHub, Hugging Face and the web, summarises the strongest sources, and turns them into concrete benchmark proposals on our own datasets. Nothing runs or changes without a person approving the exact version. Approved tests run locally in the background without competing with running benchmarks, and the agent writes reports that compare every result.</p>' +
        '<p>The agent\'s workflow is an executable graph that saves its state after every step, so it resumes safely after a restart. Like Edge AI itself, everything stays on the machine and runs on small open models, with no cloud.</p>',
      tech: ['Local LLMs', 'RAG', 'AI Agents', 'Benchmarking', 'Quantization', 'Edge AI'],
      links: [
        { label: 'Related blog post: GGUF, K-quants and I-quants', url: 'blog/quantization/' }
      ],
      video: 'assets/videos/projects/max/max-animation.mp4',
      poster: 'assets/images/projects/max/poster.jpg',
      videoFit: 'contain',
      videoBackground: '#1a1f27'
    },
    {
      id: 'codeface',
      title: 'CodeFace',
      category: 'isr',
      shortDescription: 'Deep-learning steganography that verifies ID photo integrity.',
      affiliation: 'Institute of Systems and Robotics · University of Coimbra',
      description: 'A deep-learning steganography method developed at the Institute of Systems and Robotics (ISR-UC), in partnership with Imprensa Nacional Casa da Moeda (INCM), that embeds an imperceptible secret message into a facial portrait and recovers it from a physically printed copy of an ID or travel document. CodeFace lets inspection authorities verify photo integrity on the spot with a smartphone camera, with or without internet access — without changing the portrait\'s visible appearance. Protected by two patent filings and published in IEEE Access.',
      role: 'Researcher and developer of the CodeFace deep learning model — from initial design and prototyping through training and testing.',
      tech: ['Deep Learning', 'Steganography', 'Computer Vision', 'Face Recognition', 'TensorFlow Lite'],
      links: [
        { label: 'Project Page (ISR-UC)', url: 'https://isr.uc.pt/projects/codeface-2?page=1' },
        { label: 'Results & Paper', url: 'https://farhadsh1992.github.io/CodeFace2/' }
      ],
      image: 'assets/images/projects/codeface/diagram.jpg',
      logo: 'assets/images/projects/codeface/logo.png',
      cardVideo: 'assets/videos/projects/codeface/encoder-decoder.mp4',
      cardPoster: 'assets/images/projects/codeface/card-poster.jpg'
    },
    {
      id: 'truim',
      title: 'TruIM',
      category: 'isr',
      shortDescription: 'Authenticating objects in certified images via steganography.',
      affiliation: 'Institute of Systems and Robotics · University of Coimbra',
      description: 'TruIM (Trust Image Understanding) develops technology to authenticate physical objects — such as printed products and fabrics — in certified images, by encoding a hidden steganographic signature directly into the object\'s printed pattern. A photo of the object can then be checked against the expected hidden signature to verify it is genuine. Funded by Trulyt Technologies Pte. Ltd.',
      tech: ['Steganography', 'Computer Vision', 'Image Authentication'],
      links: [
        { label: 'Project Page (VisTeam)', url: 'https://visteam.isr.uc.pt/projects/truim-trust-image-understanding/' }
      ],
      image: 'assets/images/projects/truim/thumb.jpg'
    },
    {
      id: 'visual-id',
      title: 'VISUAL-ID',
      category: 'isr',
      shortDescription: 'Unique visual identities for product authentication and secure ID documents.',
      affiliation: 'Institute of Systems and Robotics · University of Coimbra',
      description: 'VISUAL-ID (Unique Visual Identities in Graphics, Images and Faces) develops technology for two complementary goals: product identification and anti-counterfeiting, and civil-document authentication — all validated with commonly available devices like smartphones. On the product side, it creates visual identities with graphical codes and unique physical elements (icons, glitters, holograms, complex drawings via UniQode® technology) for stamps, labels, and documents. On the document side, it advances the TrustFace® and CodeFace® technologies for generating facial images with data encoded beyond the naked eye, decodable and validatable by smartphone. In partnership with Imprensa Nacional Casa da Moeda (INCM).',
      tech: ['Computer Vision', 'Machine Learning', 'Steganography', 'Anti-Counterfeiting'],
      links: [
        { label: 'Project Page (VisTeam)', url: 'https://visteam.isr.uc.pt/projects/visual-id-unique-visual-identities-in-graphics-images-and-faces-2/' }
      ],
      image: 'assets/images/projects/visual-id/thumb.jpg'
    },
    {
      id: 'facing',
      title: 'FACING',
      category: 'isr',
      shortDescription: 'Testing and improving face-recognition tools for ID and travel documents.',
      affiliation: 'Institute of Systems and Robotics · University of Coimbra',
      description: 'FACING ran exhaustive test batteries on INCM\'s facial-image tools for identification and travel documents, covering: processing images from medium and medium-low quality enrollment-portal cameras (including intelligent foreground/background segmentation); verifying compliance with international photo requirements for ID documents; facial recognition via feature-vector comparison for both validation (1:1) and identification (1:n); and liveness detection to distinguish a real face from fraudulent artifacts. The resulting algorithms, integrating ISR-UC technology, were implemented by INCM. Funded by Imprensa Nacional Casa da Moeda (INCM).',
      tech: ['Face Recognition', 'Computer Vision', 'Liveness Detection', 'Machine Learning'],
      links: [
        { label: 'Project Page (VisTeam)', url: 'https://visteam.isr.uc.pt/projects/facing-2/' },
        { label: 'Paper: Young Labeled Faces in the Wild (YLFW)', url: 'https://visteam.isr.uc.pt/publications/young-labeled-faces-in-the-wild-ylfw-a-dataset-for-children-faces-recognition/' },
        { label: 'Paper: Facial Biometrics for ID Document Validation', url: 'https://visteam.isr.uc.pt/publications/towards-facial-biometrics-for-id-document-validation-inmobile-devices/' }
      ],
      image: 'assets/images/projects/facing/thumb.webp'
    },
    {
      id: 't801',
      title: 'T-801',
      category: 'personal',
      shortDescription: 'The hybrid RAG assistant on this website, answering questions from the CV, projects and blog.',
      affiliation: 'Personal Project',
      descriptionHtml: '<p><strong>T-801</strong> is the AI assistant that lives on this website: the round button in the bottom-right corner of every page, and the full chat on the AI Twin page. It answers questions about my CV, projects and blog <strong>only from the website\'s own content</strong>, and every answer links back to the exact page section it came from.</p>' +
        '<p>It is a <strong>hybrid RAG</strong> (retrieval-augmented generation) system. An indexing step reads the site\'s pages, cleans them and splits them into overlapping chunks, then stores them in one SQLite file twice: in an <strong>FTS5</strong> full-text index for keyword search with BM25, and as multilingual sentence embeddings in <strong>sqlite-vec</strong> for semantic search. For each question both searches run, their rankings are merged with <strong>Reciprocal Rank Fusion</strong>, and a relevance check drops weak matches, so off-topic questions get a polite \"not found\" instead of a guess. Questions about me search the CV and projects first.</p>' +
        '<p>The best passages then go to a small open language model, <strong>Qwen3 1.7B</strong> (or the experimental 1.58-bit <strong>BitNet 2B</strong>), which writes a short answer in the visitor\'s language. The models run on CPU with llama.cpp on a free Hugging Face Space, so the whole assistant costs nothing to host; if the model is unavailable, T-801 simply shows the passages it found. The AI Twin page also shows each step live: the searches, the fusion scores and the answer.</p>',
      tech: ['RAG', 'SQLite FTS5', 'sqlite-vec', 'Embeddings', 'llama.cpp', 'Qwen3', 'FastAPI'],
      links: [
        { label: 'Try it: AI Twin page', url: 'ai-twin.html' },
        { label: 'Related blog post: GGUF, K-quants and I-quants', url: 'blog/quantization/' }
      ],
      image: 'assets/images/projects/t801/workflow.jpg',
      cardImage: 'assets/images/projects/t801/card.jpg'
    },
    {
      id: 't802',
      title: 'T-802',
      category: 'personal',
      shortDescription: 'An Active Hybrid RAG assistant app for Mac and iPhone that works with your own files, the web and local LLMs.',
      affiliation: 'Personal Project',
      descriptionHtml: '<p><strong>T-802</strong> takes <strong>T-801</strong>, the assistant on this website, and turns it into an installable app for macOS and iPhone, with Linux, Windows and Android builds from the same code. It keeps the website\'s look and its hybrid search, and it ships with the website\'s knowledge built in. You can then add your own knowledge base: PDFs, spreadsheets, Word files, code, notes and pictures (read with OCR) go into one local <strong>SQLite</strong> database with multilingual embeddings, and every spreadsheet sheet also becomes a real SQL table.</p>' +
        '<p>It is an <strong>Active RAG</strong> agent. When the local knowledge is not enough, T-802 rewrites the question and also searches the internet, files on the device, <strong>MCP servers</strong> and your tables (text-to-SQL). It ranks every source together and checks its own answer before replying. An intent router sends each request to the right place: direct model work such as translation, the RAG agent for questions, or tool agents for tasks like reminders, documents, links, calendar and mail. Anything that sends or deletes waits for your approval, and a live workflow graph shows every step.</p>' +
        '<p>The models are your choice and can stay on the device: <strong>Apple Intelligence</strong> (Foundation Models), <strong>MLX</strong> models on Apple silicon, Ollama, OpenAI-compatible servers such as llama.cpp, or WebGPU models in the app. It also has voice chat with on-device Whisper, a mode where T-802 speaks for you in a conversation (English, Portuguese or Farsi), chat history with pinned chats, and signed automatic updates from GitHub.</p>',
      tech: ['Tauri 2', 'Rust', 'Swift', 'JavaScript', 'Active RAG', 'AI Agents', 'MCP', 'MLX', 'Apple Foundation Models', 'SQLite'],
      links: [
        { label: 'The website version: AI Twin page', url: 'ai-twin.html' }
      ],
      graph: 't802-workflow',
      cardImage: 'assets/images/projects/t802/card.jpg'
    },
    {
      id: 'maziar',
      title: 'Maziar',
      category: 'personal',
      shortDescription: 'A project manager, paper-submission tracker and paper library with a local AI assistant.',
      affiliation: 'Personal Project',
      description: 'Maziar is a personal project manager, paper-submission tracker and paper library with a local AI assistant. It follows each paper end-to-end — venue, deadline, tasks and rebuttal — keeps the papers you read in one library, and lets an AI assistant running on your own machine help with them. It started as a native macOS app (SwiftUI/AppKit), with a GTK4/libadwaita + Python rewrite for Linux and a lightweight Chrome/Firefox browser extension for editing LaTeX directly with a local compile server, all kept in sync as separate, independently evolving codebases.',
      tech: ['SwiftUI', 'GTK4', 'Python', 'LaTeX', 'Browser Extension'],
      links: [
        { label: 'GitHub: macOS', url: 'https://github.com/farhadsh1992/maziar-macos' },
        { label: 'GitHub: Linux', url: 'https://github.com/farhadsh1992/maziar-linux' },
        { label: 'GitHub: Browser Extension', url: 'https://github.com/farhadsh1992/maziar-extension' }
      ],
      video: 'assets/videos/projects/maziar/demo.mp4',
      poster: 'assets/images/projects/maziar/poster.jpg',
      logo: 'assets/images/projects/maziar/logo.png'
    },
    {
      id: 'numenor',
      title: 'Numenor',
      category: 'personal',
      shortDescription: 'A local LaTeX writing workspace with AI help, live PDF preview and SyncTeX.',
      affiliation: 'Personal Project',
      descriptionHtml: '<p>Numenor is a local LaTeX writing workspace: a project file tree, a code editor and a live PDF preview side by side, with AI help for writing. It runs on your own computer, so projects stay in a local folder. It is also the second LaTeX editor inside <strong>Maziar</strong>, the macOS paper-writing app it was built for, and runs perfectly well on its own.</p>' +
        '<p>It compiles with pdfLaTeX, XeLaTeX, LuaLaTeX, latexmk or Tectonic, keeps the PDF view in place across recompiles, and jumps between source and PDF with SyncTeX. Projects start from conference templates (ACL, CVPR, NeurIPS, ICML) or an arXiv/zip import, and a problems panel, outline, search and per-save history with restore help while writing.</p>' +
        '<p>AI help can run fully on-device (a managed Qwen3 model via llama.cpp, Apple Intelligence or Ollama) or through an OpenAI-compatible endpoint or Gemini, with credentials kept in the macOS Keychain. Projects can be shared with collaborators through per-person links and access codes, with live cursors and edit/view rights, and mirrored into Google Drive, SharePoint, Dropbox or iCloud folders.</p>' +
        '<p>Based on the open-source OpenPrism project.</p>',
      tech: ['TypeScript', 'Node.js', 'LaTeX', 'SyncTeX', 'llama.cpp', 'Real-time collaboration'],
      links: [
        { label: 'GitHub: Numenor', url: 'https://github.com/farhadsh1992/numenor' },
        { label: 'GitHub: Maziar (macOS)', url: 'https://github.com/farhadsh1992/maziar-macos' }
      ],
      image: 'assets/images/projects/numenor/cover-wide.jpg',
      cardImage: 'assets/images/projects/numenor/thumb.jpg'
    },
    {
      id: 'cv-autofill',
      title: 'Farhad\'s CV AutoFill',
      category: 'personal',
      shortDescription: 'A browser extension that autofills job applications with AI.',
      affiliation: 'Personal Project',
      description: 'Farhad\'s CV AutoFill is a browser extension (Chrome/Firefox/Safari/Orion) that autofills job application forms and generates tailored cover letters and CVs using AI, paired with a native SwiftUI Mac companion app that adds richer local document handling and CLI provider support via a native messaging bridge.',
      tech: ['Browser Extension', 'JavaScript', 'SwiftUI', 'AI'],
      links: [
        { label: 'GitHub: Browser Extension', url: 'https://github.com/farhadsh1992/cv-autofill-extension' },
        { label: 'GitHub: Mac App', url: 'https://github.com/farhadsh1992/cv-autofill-mac-app' }
      ],
      image: 'assets/images/projects/cv-autofill/thumb.png',
      logo: 'assets/images/projects/cv-autofill/logo.png',
      logoSize: '6.5rem',
      logoSizeModal: '9rem'
    },
    {
      id: 'xt-arm',
      title: 'XT-ARM',
      category: 'personal',
      shortDescription: 'Robust Simulation System (RoSS) is a noise-simulation platform and benchmark for evaluating printable DL and ML models.',
      affiliation: 'Personal Project',
      descriptionHtml: '<p>Robust Simulation System (RoSS) is a noise-simulation platform and benchmark for evaluating deep learning and machine learning models that normally require physical print-and-camera testing.</p>' +
        '<p>The project has two main components. First, it uses a fast, programmable robotic system to capture images of printed papers and cards efficiently. We use NVIDIA’s <a href="https://github.com/nvidia-isaac/video_to_data" target="_blank" rel="noopener noreferrer">Video-to-Data (V2D)</a> framework together with a robotic arm. The arm can be programmed by demonstrating the desired hand movements under predefined conditions, enabling rapid and consistent image capture. This system supports faster dataset collection and physical testing.</p>' +
        '<p>Second, RoSS develops neural networks that simulate print-and-capture degradation caused by different printers, cameras, and lighting conditions.</p>' +
        '<p>RoSS enables researchers to evaluate models digitally under realistic simulated conditions, reducing the cost and time associated with repeated printing and camera-based experiments. Our goal is to show that RoSS results closely match real-world performance in applications such as watermarking, face detection, and face verification using printed facial images.</p>',
      tech: ['Python', 'GTK4', 'SwiftUI', 'Computer Vision', 'AI'],
      image: 'assets/images/projects/xt-arm/thumb.png',
      logo: 'assets/images/projects/xt-arm/logo.png',
      logoSize: '5.5rem',
      logoSizeModal: '7.5rem'
    }
  ];

  // Looping card/modal videos. Safari and iPhone/iPad cannot play MP4 from this host (no byte ranges), so they get
  // the HLS copy: assets/videos/projects/<name>/<file>.mp4 -> assets/videos/projects/hls/<name>/index.m3u8
  // (built with a silent audio track, which Safari needs to start an HLS stream).
  var APPLE = /^Apple/.test(navigator.vendor || '');
  function setVideoSource(video, src) {
    var m = /^assets\/videos\/projects\/([^/]+)\/[^/]+\.mp4$/.exec(src);
    if (APPLE && m && video.canPlayType('application/vnd.apple.mpegurl')) {
      video.src = 'assets/videos/projects/hls/' + m[1] + '/index.m3u8';
    } else {
      video.src = src;
    }
  }
  function loopVideo(src, poster) {
    var video = document.createElement('video');
    video.muted = true;
    video.defaultMuted = true;
    video.setAttribute('muted', '');
    video.autoplay = true;
    video.loop = true;
    video.playsInline = true;
    video.setAttribute('playsinline', '');
    video.preload = 'auto';
    if (poster) video.poster = poster;
    setVideoSource(video, src);
    return video;
  }

  // Glass gallery card (styles: projects-gallery.css)
  function buildCard(project) {
    var card = document.createElement('article');
    card.className = 'pg-card';
    card.setAttribute('data-project-id', project.id);
    card.setAttribute('data-category', project.category || '');

    var surface = document.createElement('div');
    surface.className = 'pg-surface';

    var art = document.createElement('div');
    art.className = 'pg-art';
    var cardVideoSrc = project.cardVideo || project.video;
    var cardImageSrc = project.cardImage || project.image;
    if (cardVideoSrc) {
      var video = loopVideo(cardVideoSrc, project.cardPoster || project.poster);
      video.className = 'project-card-video';
      video.setAttribute('aria-hidden', 'true');
      art.appendChild(video);
    } else if (cardImageSrc) {
      var img = document.createElement('img');
      img.className = 'pg-still';
      img.src = cardImageSrc;
      img.alt = '';
      img.loading = 'lazy';
      art.appendChild(img);
    } else if (project.gradient) {
      art.style.background = project.gradient;
    }
    if (project.logo) {
      var badge = document.createElement('img');
      badge.className = 'project-card-logo';
      badge.src = project.logo;
      badge.alt = '';
      if (project.logoSize) {
        badge.style.width = project.logoSize;
        badge.style.height = project.logoSize;
      }
      art.appendChild(badge);
    }

    var copy = document.createElement('div');
    copy.className = 'pg-copy';
    if (project.affiliation) {
      var affiliation = document.createElement('p');
      affiliation.className = 'pg-aff';
      affiliation.textContent = project.affiliation;
      copy.appendChild(affiliation);
    }
    var title = document.createElement('h2');
    title.textContent = project.title;
    copy.appendChild(title);
    var desc = document.createElement('p');
    desc.className = 'pg-summary';
    desc.textContent = project.shortDescription || '';
    copy.appendChild(desc);
    var open = document.createElement('button');
    open.type = 'button';
    open.className = 'pg-open';
    open.setAttribute('aria-label', 'View ' + project.title + ' details');
    open.innerHTML = '<span data-en="View project" data-pt="Ver projeto" data-nl="Bekijk project" data-de="Projekt ansehen" data-fr="Voir le projet" data-it="Vedi progetto" data-es="Ver proyecto">View project</span> <span aria-hidden="true">↗</span>';
    copy.appendChild(open);

    surface.appendChild(art);
    surface.appendChild(copy);
    card.appendChild(surface);

    card.addEventListener('click', function () { openModal(project); });

    // Tilt and moving light under the mouse
    card.addEventListener('pointermove', function (e) {
      if (!TILT.matches || e.pointerType !== 'mouse') return;
      var r = card.getBoundingClientRect();
      var x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      card.style.setProperty('--tilt-x', ((0.5 - y) * 7) + 'deg');
      card.style.setProperty('--tilt-y', ((x - 0.5) * 9) + 'deg');
      card.style.setProperty('--light-x', (x * 100) + '%');
      card.style.setProperty('--light-y', (y * 100) + '%');
    });
    card.addEventListener('pointerleave', function () {
      ['--tilt-x', '--tilt-y', '--light-x', '--light-y'].forEach(function (k) { card.style.removeProperty(k); });
    });

    return card;
  }
  var TILT = window.matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)');

  function renderGrid() {
    var grid = document.getElementById('projects-grid');
    if (!grid) return;
    PROJECTS.forEach(function (project) {
      grid.appendChild(buildCard(project));
    });
    // Start each card video when it comes into view (some browsers hold back autoplay for videos off screen
    // or in low-power mode), and pause it again when it leaves, to save battery.
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          var v = en.target;
          if (en.isIntersecting) { var p = v.play(); if (p && p.catch) p.catch(function () {}); }
          else v.pause();
        });
      }, { rootMargin: '120px 0px' });
      grid.querySelectorAll('video').forEach(function (v) { io.observe(v); });
    }
    // site.js has already translated the page by now: translate the new "View project" buttons too.
    var lang = document.documentElement.getAttribute('lang') || 'en';
    grid.querySelectorAll('[data-en]').forEach(function (el) {
      el.textContent = el.getAttribute('data-' + lang) || el.getAttribute('data-en');
    });
  }

  var modal = null;
  var lastFocusedCard = null;

  function openModal(project) {
    if (!modal) return;

    var media = document.getElementById('project-modal-media');
    media.innerHTML = '';
    media.style.backgroundImage = '';
    media.style.background = '';
    var dialog = modal.querySelector('.project-modal-dialog');
    media.classList.toggle('project-modal-media--graph', !!project.graph);
    if (dialog) dialog.classList.toggle('project-modal-dialog--wide', !!project.graph);
    if (project.graph && window.T802Graph) {
      window.T802Graph.render(media);
    } else if (project.video) {
      var modalVideo = loopVideo(project.video, project.poster);
      modalVideo.className = 'project-modal-video';
      modalVideo.controls = true;
      if (project.videoFit) modalVideo.style.objectFit = project.videoFit;
      if (project.videoBackground) media.style.background = project.videoBackground;
      media.appendChild(modalVideo);
    } else if (project.image) {
      media.style.backgroundImage = 'url(' + project.image + ')';
    } else if (project.gradient) {
      media.style.background = project.gradient;
    }

    if (project.logo) {
      var modalBadge = document.createElement('img');
      modalBadge.className = 'project-modal-logo';
      modalBadge.src = project.logo;
      modalBadge.alt = '';
      if (project.logoSizeModal) {
        modalBadge.style.width = project.logoSizeModal;
        modalBadge.style.height = project.logoSizeModal;
      }
      media.appendChild(modalBadge);
    }

    document.getElementById('project-modal-title').textContent = project.title;

    var affiliationEl = document.getElementById('project-modal-affiliation');
    affiliationEl.textContent = project.affiliation || '';
    affiliationEl.hidden = !project.affiliation;

    var descriptionEl = document.getElementById('project-modal-description');
    if (project.descriptionHtml) {
      descriptionEl.innerHTML = project.descriptionHtml;
    } else {
      descriptionEl.textContent = project.description || project.shortDescription || '';
    }

    var roleEl = document.getElementById('project-modal-role');
    roleEl.innerHTML = '';
    if (project.role) {
      var roleHeading = document.createElement('h3');
      roleHeading.textContent = 'My Role';
      var roleText = document.createElement('p');
      roleText.textContent = project.role;
      roleEl.appendChild(roleHeading);
      roleEl.appendChild(roleText);
      roleEl.hidden = false;
    } else {
      roleEl.hidden = true;
    }

    var techEl = document.getElementById('project-modal-tech');
    techEl.innerHTML = '';
    (project.tech || []).forEach(function (t) {
      var chip = document.createElement('span');
      chip.className = 'project-tech-chip';
      chip.textContent = t;
      techEl.appendChild(chip);
    });

    var linksEl = document.getElementById('project-modal-links');
    linksEl.innerHTML = '';
    (project.links || []).forEach(function (l) {
      var a = document.createElement('a');
      a.className = 'download-btn download-btn--sm';
      a.href = l.url;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.textContent = l.label;
      linksEl.appendChild(a);
    });

    lastFocusedCard = document.activeElement;
    modal.classList.add('is-open');
    modal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    modal.querySelector('.project-modal-close').focus();
  }

  function findProject(id) {
    id = decodeURIComponent(id || '');
    for (var i = 0; i < PROJECTS.length; i++) {
      if (PROJECTS[i].id === id) return PROJECTS[i];
    }
    return null;
  }

  // Links like my-projects.html#codeface (e.g. from the T801 chat) open that project.
  function openFromHash() {
    var project = location.hash && findProject(location.hash.slice(1));
    if (project) openModal(project);
  }

  function closeModal() {
    if (!modal) return;
    modal.classList.remove('is-open');
    modal.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    // Opened from a link like my-projects.html#codeface: drop the hash so the same link works again.
    if (location.hash && findProject(location.hash.slice(1))) {
      history.replaceState(null, '', location.pathname + location.search);
    }
    if (lastFocusedCard && typeof lastFocusedCard.focus === 'function') {
      lastFocusedCard.focus();
    }
  }

  function applyFilter(filter) {
    document.querySelectorAll('#projects-grid .pg-card').forEach(function (card) {
      var matches = filter === 'all' || card.getAttribute('data-category') === filter;
      card.hidden = !matches;
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    modal = document.getElementById('project-modal');
    if (!modal) return;

    renderGrid();
    openFromHash();
    window.addEventListener('hashchange', openFromHash);

    modal.querySelectorAll('[data-close-modal]').forEach(function (el) {
      el.addEventListener('click', closeModal);
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && modal.classList.contains('is-open')) {
        closeModal();
      }
    });

    var filterNav = document.getElementById('project-filter');
    if (filterNav) {
      filterNav.querySelectorAll('.project-filter-btn').forEach(function (btn) {
        btn.addEventListener('click', function () {
          filterNav.querySelectorAll('.project-filter-btn').forEach(function (b) {
            b.classList.remove('is-active');
          });
          btn.classList.add('is-active');
          applyFilter(btn.getAttribute('data-filter'));
        });
      });
    }
  });
})();
