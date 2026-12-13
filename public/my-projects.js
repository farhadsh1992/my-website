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
  // Every project's write-up in the popup follows one outline (story: the seven parts below, each in the site's
  // seven languages; the same texts as the Projects tables of cv.html), then Keywords (tech) and Links.
  var STORY_PARTS = ['problem', 'complexity', 'ownership', 'approach', 'obstacles', 'persistence', 'outcome'];
  var STORY_LABELS = {"columns": {"name": {"en": "Project", "pt": "Projeto", "nl": "Project", "de": "Projekt", "fr": "Projet", "it": "Progetto", "es": "Proyecto"}, "problem": {"en": "Problem", "pt": "Problema", "nl": "Probleem", "de": "Problem", "fr": "Problème", "it": "Problema", "es": "Problema"}, "complexity": {"en": "Complexity", "pt": "Complexidade", "nl": "Complexiteit", "de": "Komplexität", "fr": "Complexité", "it": "Complessità", "es": "Complejidad"}, "ownership": {"en": "Ownership", "pt": "Responsabilidade", "nl": "Eigenaarschap", "de": "Verantwortung", "fr": "Responsabilité", "it": "Responsabilità", "es": "Responsabilidad"}, "approach": {"en": "Approach", "pt": "Abordagem", "nl": "Aanpak", "de": "Ansatz", "fr": "Approche", "it": "Approccio", "es": "Enfoque"}, "obstacles": {"en": "Obstacles", "pt": "Obstáculos", "nl": "Obstakels", "de": "Hindernisse", "fr": "Obstacles", "it": "Ostacoli", "es": "Obstáculos"}, "persistence": {"en": "Persistence", "pt": "Persistência", "nl": "Doorzettingsvermogen", "de": "Beharrlichkeit", "fr": "Persévérance", "it": "Perseveranza", "es": "Perseverancia"}, "outcome": {"en": "Outcome", "pt": "Resultado", "nl": "Resultaat", "de": "Ergebnis", "fr": "Résultat", "it": "Risultato", "es": "Resultado"}}, "questions": {"problem": {"en": "What were you trying to achieve?", "pt": "O que pretendia alcançar?", "nl": "Wat wilde je bereiken?", "de": "Was wollten Sie erreichen?", "fr": "Que cherchiez-vous à accomplir ?", "it": "Che cosa volevi ottenere?", "es": "¿Qué querías conseguir?"}, "complexity": {"en": "What made the problem particularly difficult?", "pt": "O que tornou o problema particularmente difícil?", "nl": "Wat maakte het probleem bijzonder moeilijk?", "de": "Was machte das Problem besonders schwierig?", "fr": "Qu’est-ce qui rendait le problème particulièrement difficile ?", "it": "Che cosa rendeva il problema particolarmente difficile?", "es": "¿Qué hizo que el problema fuera especialmente difícil?"}, "ownership": {"en": "What were you personally responsible for?", "pt": "Pelo que era pessoalmente responsável?", "nl": "Waarvoor was je persoonlijk verantwoordelijk?", "de": "Wofür waren Sie persönlich verantwortlich?", "fr": "De quoi étiez-vous personnellement responsable ?", "it": "Di che cosa eri personalmente responsabile?", "es": "¿De qué eras responsable personalmente?"}, "approach": {"en": "How did you break down the problem and develop a solution?", "pt": "Como decompôs o problema e desenvolveu uma solução?", "nl": "Hoe heb je het probleem opgedeeld en een oplossing ontwikkeld?", "de": "Wie haben Sie das Problem zerlegt und eine Lösung entwickelt?", "fr": "Comment avez-vous décomposé le problème et élaboré une solution ?", "it": "Come hai scomposto il problema e sviluppato una soluzione?", "es": "¿Cómo descompusiste el problema y desarrollaste una solución?"}, "obstacles": {"en": "What didn't work initially, and why?", "pt": "O que não funcionou de início, e porquê?", "nl": "Wat werkte aanvankelijk niet, en waarom?", "de": "Was hat anfangs nicht funktioniert, und warum?", "fr": "Qu’est-ce qui n’a pas fonctionné au départ, et pourquoi ?", "it": "Che cosa non ha funzionato all’inizio, e perché?", "es": "¿Qué no funcionó al principio y por qué?"}, "persistence": {"en": "How did you overcome those challenges?", "pt": "Como superou esses desafios?", "nl": "Hoe heb je die uitdagingen overwonnen?", "de": "Wie haben Sie diese Herausforderungen gemeistert?", "fr": "Comment avez-vous surmonté ces difficultés ?", "it": "Come hai superato queste difficoltà?", "es": "¿Cómo superaste esos retos?"}, "outcome": {"en": "What did you achieve, what did you learn and what would you improve?", "pt": "O que alcançou, o que aprendeu e o que melhoraria?", "nl": "Wat heb je bereikt, wat heb je geleerd en wat zou je verbeteren?", "de": "Was haben Sie erreicht, was haben Sie gelernt und was würden Sie verbessern?", "fr": "Qu’avez-vous accompli, qu’avez-vous appris et qu’amélioreriez-vous ?", "it": "Che cosa hai ottenuto, che cosa hai imparato e che cosa miglioreresti?", "es": "¿Qué lograste, qué aprendiste y qué mejorarías?"}}, "keywords": {"en": "Keywords", "pt": "Palavras-chave", "nl": "Trefwoorden", "de": "Schlagwörter", "fr": "Mots-clés", "it": "Parole chiave", "es": "Palabras clave"}, "links": {"en": "Links", "pt": "Ligações", "nl": "Links", "de": "Links", "fr": "Liens", "it": "Link", "es": "Enlaces"}};
  var PROJECTS = [
    {
      id: 'max-studio',
      title: 'MAX Studio & MAX Agent',
      category: 'edgeshore',
      shortDescription: 'A local benchmarking studio and supervised research agent for a private, on-device business AI.',
      affiliation: 'Edge Shore Consultant',
      story: {"problem": {"en": "Choose the models and settings for a private business AI that runs entirely on one machine and answers from a company's own documents.", "pt": "Escolher os modelos e as configurações de uma IA empresarial privada que corre inteiramente numa só máquina e responde a partir dos documentos da própria empresa.", "nl": "De modellen en instellingen kiezen voor een private zakelijke AI die volledig op één machine draait en antwoordt vanuit de eigen documenten van een bedrijf.", "de": "Modelle und Einstellungen für eine private Unternehmens-KI auswählen, die vollständig auf einem Rechner läuft und aus den eigenen Dokumenten eines Unternehmens antwortet.", "fr": "Choisir les modèles et les réglages d’une IA d’entreprise privée qui tourne entièrement sur une seule machine et répond à partir des propres documents de l’entreprise.", "it": "Scegliere i modelli e le impostazioni per un’IA aziendale privata che gira interamente su una sola macchina e risponde a partire dai documenti dell’azienda stessa.", "es": "Elegir los modelos y la configuración de una IA empresarial privada que funciona por completo en una sola máquina y responde a partir de los propios documentos de una empresa."}, "complexity": {"en": "Accuracy, speed and memory pull against each other on one device, across many models, quantizations, search and chunking strategies, rerankers and agent workflows.", "pt": "Precisão, velocidade e memória entram em conflito num único dispositivo, entre muitos modelos, quantizações, estratégias de pesquisa e de segmentação, rerankers e fluxos de agentes.", "nl": "Nauwkeurigheid, snelheid en geheugen trekken op één apparaat tegen elkaar in, over veel modellen, kwantisaties, zoek- en chunkingstrategieën, rerankers en agentworkflows.", "de": "Genauigkeit, Geschwindigkeit und Speicher ziehen auf einem Gerät gegeneinander, über viele Modelle, Quantisierungen, Such- und Chunking-Strategien, Reranker und Agenten-Workflows hinweg.", "fr": "Précision, vitesse et mémoire s’opposent sur un seul appareil, à travers de nombreux modèles, quantifications, stratégies de recherche et de découpage, rerankers et workflows d’agents.", "it": "Accuratezza, velocità e memoria si contrastano su un unico dispositivo, tra molti modelli, quantizzazioni, strategie di ricerca e di chunking, reranker e workflow di agenti.", "es": "Precisión, velocidad y memoria tiran en direcciones opuestas en un solo dispositivo, entre muchos modelos, cuantizaciones, estrategias de búsqueda y fragmentación, rerankers y flujos de agentes."}, "ownership": {"en": "Designed and built the benchmarking studio and MAX Agent, the supervised research agent inside it.", "pt": "Concebi e construí o estúdio de benchmarking e o MAX Agent, o agente de investigação supervisionado que o integra.", "nl": "Ontwierp en bouwde de benchmarkstudio en MAX Agent, de begeleide onderzoeksagent daarin.", "de": "Konzeption und Entwicklung des Benchmarking-Studios und von MAX Agent, dem darin integrierten überwachten Forschungsagenten.", "fr": "Conception et réalisation du studio de benchmarking et de MAX Agent, l’agent de recherche supervisé qu’il intègre.", "it": "Ho progettato e realizzato lo studio di benchmarking e MAX Agent, l’agente di ricerca supervisionato al suo interno.", "es": "Diseñé y construí el estudio de benchmarking y MAX Agent, el agente de investigación supervisado que incluye."}, "approach": {"en": "Benchmark every option on the target device, scoring accuracy together with speed and memory; the agent turns papers and repositories into benchmark proposals on our own datasets.", "pt": "Avaliar cada opção no dispositivo de destino, medindo a precisão em conjunto com a velocidade e a memória; o agente transforma artigos e repositórios em propostas de benchmark sobre os nossos próprios conjuntos de dados.", "nl": "Elke optie benchmarken op het doelapparaat, waarbij nauwkeurigheid samen met snelheid en geheugen wordt gescoord; de agent zet papers en repositories om in benchmarkvoorstellen op onze eigen datasets.", "de": "Jede Option auf dem Zielgerät benchmarken und Genauigkeit zusammen mit Geschwindigkeit und Speicher bewerten; der Agent macht aus Papers und Repositories Benchmark-Vorschläge auf unseren eigenen Datensätzen.", "fr": "Évaluer chaque option sur l’appareil cible en notant la précision avec la vitesse et la mémoire ; l’agent transforme articles et dépôts en propositions de benchmarks sur nos propres jeux de données.", "it": "Valutare ogni opzione sul dispositivo di destinazione, misurando l’accuratezza insieme a velocità e memoria; l’agente trasforma articoli e repository in proposte di benchmark sui nostri dataset.", "es": "Evaluar cada opción en el dispositivo de destino, puntuando la precisión junto con la velocidad y la memoria; el agente convierte artículos y repositorios en propuestas de benchmark sobre nuestros propios conjuntos de datos."}, "obstacles": {"en": "Published results do not carry over to one small machine, and an agent that starts tests on its own could disturb running benchmarks or change what nobody approved.", "pt": "Os resultados publicados não se transpõem para uma máquina pequena, e um agente que inicia testes por conta própria poderia perturbar benchmarks em curso ou alterar o que ninguém aprovou.", "nl": "Gepubliceerde resultaten zijn niet over te zetten naar één kleine machine, en een agent die zelf tests start kan lopende benchmarks verstoren of iets wijzigen wat niemand heeft goedgekeurd.", "de": "Veröffentlichte Ergebnisse lassen sich nicht auf einen kleinen Rechner übertragen, und ein Agent, der selbstständig Tests startet, könnte laufende Benchmarks stören oder ändern, was niemand freigegeben hat.", "fr": "Les résultats publiés ne se transposent pas à une petite machine, et un agent qui lance des tests de lui-même pourrait perturber des benchmarks en cours ou modifier ce que personne n’a approuvé.", "it": "I risultati pubblicati non si trasferiscono a una piccola macchina, e un agente che avvia test da solo potrebbe disturbare i benchmark in corso o modificare ciò che nessuno ha approvato.", "es": "Los resultados publicados no se trasladan a una máquina pequeña, y un agente que lanza pruebas por su cuenta podría alterar benchmarks en curso o cambiar lo que nadie aprobó."}, "persistence": {"en": "Every test waits for a person to approve the exact version and runs in the background without competing with benchmarks; the workflow saves its state after each step, so it resumes after a restart.", "pt": "Cada teste aguarda que uma pessoa aprove a versão exata e corre em segundo plano sem competir com os benchmarks; o fluxo guarda o seu estado após cada passo, pelo que é retomado após um reinício.", "nl": "Elke test wacht tot een persoon de exacte versie goedkeurt en draait op de achtergrond zonder met benchmarks te concurreren; de workflow slaat na elke stap zijn toestand op, zodat hij na een herstart verdergaat.", "de": "Jeder Test wartet, bis ein Mensch die genaue Version freigibt, und läuft im Hintergrund, ohne mit Benchmarks zu konkurrieren; der Workflow speichert nach jedem Schritt seinen Zustand und setzt daher nach einem Neustart fort.", "fr": "Chaque test attend qu’une personne approuve la version exacte et s’exécute en arrière-plan sans concurrencer les benchmarks ; le workflow enregistre son état après chaque étape et reprend donc après un redémarrage.", "it": "Ogni test attende che una persona approvi la versione esatta e gira in background senza competere con i benchmark; il workflow salva il suo stato dopo ogni passo, così riprende dopo un riavvio.", "es": "Cada prueba espera a que una persona apruebe la versión exacta y se ejecuta en segundo plano sin competir con los benchmarks; el flujo guarda su estado tras cada paso, así que se reanuda tras un reinicio."}, "outcome": {"en": "Design choices backed by measurements instead of intuition, with reports comparing every result. Everything stays on the machine, on small open models, with no cloud.", "pt": "Decisões de design apoiadas em medições e não na intuição, com relatórios que comparam todos os resultados. Tudo fica na máquina, com modelos abertos pequenos, sem nuvem.", "nl": "Ontwerpkeuzes onderbouwd met metingen in plaats van intuïtie, met rapporten die elk resultaat vergelijken. Alles blijft op de machine, op kleine open modellen, zonder cloud.", "de": "Designentscheidungen auf Basis von Messungen statt Intuition, mit Berichten, die jedes Ergebnis vergleichen. Alles bleibt auf dem Rechner, mit kleinen offenen Modellen, ohne Cloud.", "fr": "Des choix de conception fondés sur des mesures plutôt que sur l’intuition, avec des rapports comparant chaque résultat. Tout reste sur la machine, avec de petits modèles ouverts, sans cloud.", "it": "Scelte progettuali basate su misure anziché sull’intuizione, con report che confrontano ogni risultato. Tutto resta sulla macchina, con piccoli modelli aperti, senza cloud.", "es": "Decisiones de diseño respaldadas por mediciones en lugar de intuición, con informes que comparan cada resultado. Todo se queda en la máquina, con modelos abiertos pequeños, sin nube."}},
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
      story: {"problem": {"en": "Let inspectors check on the spot, with a smartphone, that the portrait on a printed ID or travel document is genuine.", "pt": "Permitir que os inspetores verifiquem no local, com um smartphone, que o retrato num documento de identificação ou de viagem impresso é autêntico.", "nl": "Inspecteurs ter plekke met een smartphone laten controleren of het portret op een gedrukt identiteits- of reisdocument echt is.", "de": "Prüfern ermöglichen, vor Ort mit einem Smartphone zu kontrollieren, ob das Porträt auf einem gedruckten Ausweis- oder Reisedokument echt ist.", "fr": "Permettre aux contrôleurs de vérifier sur place, avec un smartphone, que le portrait d’une pièce d’identité ou d’un document de voyage imprimé est authentique.", "it": "Consentire agli ispettori di verificare sul posto, con uno smartphone, che il ritratto su un documento d’identità o di viaggio stampato sia autentico.", "es": "Permitir a los inspectores comprobar in situ, con un smartphone, que el retrato de un documento de identidad o de viaje impreso es auténtico."}, "complexity": {"en": "The hidden message must stay invisible yet survive printing and camera capture, and the check must work with or without internet access.", "pt": "A mensagem oculta tem de permanecer invisível, mas sobreviver à impressão e à captura por câmara, e a verificação tem de funcionar com ou sem acesso à internet.", "nl": "De verborgen boodschap moet onzichtbaar blijven en toch printen en camera-opname overleven, en de controle moet met of zonder internettoegang werken.", "de": "Die versteckte Nachricht muss unsichtbar bleiben und dennoch Druck und Kameraaufnahme überstehen, und die Prüfung muss mit oder ohne Internetzugang funktionieren.", "fr": "Le message caché doit rester invisible tout en résistant à l’impression et à la capture par caméra, et la vérification doit fonctionner avec ou sans accès à Internet.", "it": "Il messaggio nascosto deve restare invisibile ma sopravvivere alla stampa e all’acquisizione con fotocamera, e la verifica deve funzionare con o senza accesso a Internet.", "es": "El mensaje oculto debe seguir siendo invisible y aun así sobrevivir a la impresión y a la captura con cámara, y la comprobación debe funcionar con o sin acceso a internet."}, "ownership": {"en": "Researcher and developer of the CodeFace deep learning model, from first design and prototyping through training and testing.", "pt": "Investigador e programador do modelo de deep learning CodeFace, desde o primeiro design e prototipagem até ao treino e aos testes.", "nl": "Onderzoeker en ontwikkelaar van het deep-learningmodel CodeFace, van eerste ontwerp en prototype tot training en testen.", "de": "Forscher und Entwickler des Deep-Learning-Modells CodeFace, vom ersten Entwurf und Prototyping bis zu Training und Tests.", "fr": "Chercheur et développeur du modèle de deep learning CodeFace, de la première conception et du prototypage jusqu’à l’entraînement et aux tests.", "it": "Ricercatore e sviluppatore del modello di deep learning CodeFace, dalla prima progettazione e prototipazione fino all’addestramento e ai test.", "es": "Investigador y desarrollador del modelo de deep learning CodeFace, desde el primer diseño y prototipado hasta el entrenamiento y las pruebas."}, "approach": {"en": "A deep-learning steganography model that embeds an imperceptible secret message in the portrait and recovers it from a photo of the printed document.", "pt": "Um modelo de esteganografia com deep learning que incorpora uma mensagem secreta impercetível no retrato e a recupera a partir de uma fotografia do documento impresso.", "nl": "Een steganografiemodel op basis van deep learning dat een onwaarneembare geheime boodschap in het portret verwerkt en die terughaalt uit een foto van het gedrukte document.", "de": "Ein Deep-Learning-Steganografiemodell, das eine nicht wahrnehmbare geheime Nachricht in das Porträt einbettet und sie aus einem Foto des gedruckten Dokuments wiederherstellt.", "fr": "Un modèle de stéganographie par deep learning qui intègre un message secret imperceptible dans le portrait et le récupère à partir d’une photo du document imprimé.", "it": "Un modello di steganografia basato sul deep learning che inserisce un messaggio segreto impercettibile nel ritratto e lo recupera da una foto del documento stampato.", "es": "Un modelo de esteganografía con deep learning que incrusta un mensaje secreto imperceptible en el retrato y lo recupera a partir de una foto del documento impreso."}, "obstacles": {"en": "Print-and-capture distortion from printers, paper, cameras and light damages a hidden signal that a purely digital model would read easily.", "pt": "A distorção de impressão e captura causada por impressoras, papel, câmaras e luz danifica um sinal oculto que um modelo puramente digital leria facilmente.", "nl": "Vervorming door printen en vastleggen, door printers, papier, camera’s en licht, beschadigt een verborgen signaal dat een puur digitaal model gemakkelijk zou lezen.", "de": "Druck-und-Aufnahme-Verzerrungen durch Drucker, Papier, Kameras und Licht beschädigen ein verstecktes Signal, das ein rein digitales Modell leicht lesen würde.", "fr": "La distorsion d’impression et de capture due aux imprimantes, au papier, aux caméras et à la lumière altère un signal caché qu’un modèle purement numérique lirait facilement.", "it": "La distorsione di stampa e acquisizione dovuta a stampanti, carta, fotocamere e luce danneggia un segnale nascosto che un modello puramente digitale leggerebbe facilmente.", "es": "La distorsión de impresión y captura que causan impresoras, papel, cámaras y luz daña una señal oculta que un modelo puramente digital leería con facilidad."}, "persistence": {"en": "Trained and tested the model against print-and-capture conditions until the message could be recovered from physical printed copies.", "pt": "Treinei e testei o modelo em condições de impressão e captura até a mensagem poder ser recuperada de cópias impressas físicas.", "nl": "Trainde en testte het model onder print-en-opnameomstandigheden tot de boodschap uit fysieke gedrukte exemplaren kon worden teruggehaald.", "de": "Training und Test des Modells unter Druck-und-Aufnahme-Bedingungen, bis sich die Nachricht aus physischen Ausdrucken wiederherstellen ließ.", "fr": "Entraînement et test du modèle dans des conditions d’impression et de capture jusqu’à ce que le message puisse être récupéré sur des copies imprimées physiques.", "it": "Ho addestrato e testato il modello in condizioni di stampa e acquisizione finché il messaggio non è stato recuperabile da copie stampate fisiche.", "es": "Entrené y probé el modelo en condiciones de impresión y captura hasta que el mensaje pudo recuperarse de copias impresas físicas."}, "outcome": {"en": "Two patent filings and a paper in IEEE Access, developed with Imprensa Nacional Casa da Moeda (INCM); the portrait's visible appearance stays unchanged.", "pt": "Dois pedidos de patente e um artigo na IEEE Access, desenvolvidos com a Imprensa Nacional Casa da Moeda (INCM); o aspeto visível do retrato mantém-se inalterado.", "nl": "Twee octrooiaanvragen en een paper in IEEE Access, ontwikkeld met Imprensa Nacional Casa da Moeda (INCM); het zichtbare uiterlijk van het portret blijft ongewijzigd.", "de": "Zwei Patentanmeldungen und ein Artikel in IEEE Access, entwickelt mit der Imprensa Nacional Casa da Moeda (INCM); das sichtbare Erscheinungsbild des Porträts bleibt unverändert.", "fr": "Deux dépôts de brevet et un article dans IEEE Access, développés avec l’Imprensa Nacional Casa da Moeda (INCM) ; l’apparence visible du portrait reste inchangée.", "it": "Due domande di brevetto e un articolo su IEEE Access, sviluppati con Imprensa Nacional Casa da Moeda (INCM); l’aspetto visibile del ritratto resta invariato.", "es": "Dos solicitudes de patente y un artículo en IEEE Access, desarrollados con la Imprensa Nacional Casa da Moeda (INCM); el aspecto visible del retrato no cambia."}},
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
      story: {"problem": {"en": "Authenticate physical objects, such as printed products and fabrics, from certified images.", "pt": "Autenticar objetos físicos, como produtos impressos e tecidos, a partir de imagens certificadas.", "nl": "Fysieke objecten, zoals gedrukte producten en stoffen, authenticeren op basis van gecertificeerde beelden.", "de": "Physische Objekte wie Druckerzeugnisse und Stoffe anhand zertifizierter Bilder authentifizieren.", "fr": "Authentifier des objets physiques, comme des produits imprimés et des tissus, à partir d’images certifiées.", "it": "Autenticare oggetti fisici, come prodotti stampati e tessuti, a partire da immagini certificate.", "es": "Autenticar objetos físicos, como productos impresos y tejidos, a partir de imágenes certificadas."}, "complexity": {"en": "The signature has to live inside the object's own printed pattern and still be read from an ordinary photo.", "pt": "A assinatura tem de estar no próprio padrão impresso do objeto e, ainda assim, ser lida a partir de uma fotografia comum.", "nl": "De handtekening moet in het eigen gedrukte patroon van het object zitten en toch uit een gewone foto te lezen zijn.", "de": "Die Signatur muss im eigenen Druckmuster des Objekts stecken und trotzdem aus einem gewöhnlichen Foto lesbar sein.", "fr": "La signature doit résider dans le motif imprimé de l’objet lui-même et rester lisible sur une photo ordinaire.", "it": "La firma deve trovarsi nel motivo stampato dell’oggetto stesso ed essere comunque leggibile da una foto qualsiasi.", "es": "La firma tiene que estar dentro del propio patrón impreso del objeto y aun así leerse desde una foto corriente."}, "ownership": {"en": "Research and development of the steganographic signature at ISR-Coimbra.", "pt": "Investigação e desenvolvimento da assinatura esteganográfica no ISR-Coimbra.", "nl": "Onderzoek naar en ontwikkeling van de steganografische handtekening bij ISR-Coimbra.", "de": "Forschung und Entwicklung der steganografischen Signatur am ISR-Coimbra.", "fr": "Recherche et développement de la signature stéganographique à l’ISR-Coimbra.", "it": "Ricerca e sviluppo della firma steganografica presso l’ISR-Coimbra.", "es": "Investigación y desarrollo de la firma esteganográfica en el ISR-Coimbra."}, "approach": {"en": "Encode a hidden steganographic signature directly into the printed pattern, then check a photo of the object against the expected signature.", "pt": "Codificar uma assinatura esteganográfica oculta diretamente no padrão impresso e depois comparar uma fotografia do objeto com a assinatura esperada.", "nl": "Een verborgen steganografische handtekening rechtstreeks in het gedrukte patroon coderen en daarna een foto van het object toetsen aan de verwachte handtekening.", "de": "Eine versteckte steganografische Signatur direkt in das Druckmuster codieren und dann ein Foto des Objekts mit der erwarteten Signatur abgleichen.", "fr": "Encoder une signature stéganographique cachée directement dans le motif imprimé, puis comparer une photo de l’objet à la signature attendue.", "it": "Codificare una firma steganografica nascosta direttamente nel motivo stampato, poi confrontare una foto dell’oggetto con la firma attesa.", "es": "Codificar una firma esteganográfica oculta directamente en el patrón impreso y luego cotejar una foto del objeto con la firma esperada."}, "obstacles": {"en": "Printed and textured surfaces such as fabric distort the pattern, so a signature that works on paper can fail on the object.", "pt": "Superfícies impressas e texturadas, como o tecido, distorcem o padrão, pelo que uma assinatura que funciona em papel pode falhar no objeto.", "nl": "Gedrukte en getextureerde oppervlakken zoals stof vervormen het patroon, zodat een handtekening die op papier werkt op het object kan falen.", "de": "Bedruckte und strukturierte Oberflächen wie Stoff verzerren das Muster, sodass eine Signatur, die auf Papier funktioniert, am Objekt scheitern kann.", "fr": "Les surfaces imprimées et texturées comme le tissu déforment le motif, si bien qu’une signature qui fonctionne sur papier peut échouer sur l’objet.", "it": "Le superfici stampate e testurizzate come il tessuto distorcono il motivo, quindi una firma che funziona su carta può fallire sull’oggetto.", "es": "Las superficies impresas y con textura, como el tejido, distorsionan el patrón, así que una firma que funciona en papel puede fallar en el objeto."}, "persistence": {"en": "Tested the signature on photos of real printed objects, building on the print-and-capture work of CodeFace.", "pt": "Testei a assinatura em fotografias de objetos impressos reais, partindo do trabalho de impressão e captura do CodeFace.", "nl": "Testte de handtekening op foto’s van echte gedrukte objecten, voortbouwend op het print-en-opnamewerk van CodeFace.", "de": "Test der Signatur an Fotos realer bedruckter Objekte, aufbauend auf der Druck-und-Aufnahme-Arbeit von CodeFace.", "fr": "Test de la signature sur des photos d’objets imprimés réels, en s’appuyant sur le travail d’impression et de capture de CodeFace.", "it": "Ho testato la firma su foto di oggetti stampati reali, partendo dal lavoro di stampa e acquisizione di CodeFace.", "es": "Probé la firma en fotos de objetos impresos reales, a partir del trabajo de impresión y captura de CodeFace."}, "outcome": {"en": "A way to tell a genuine object from a copy with one photo. Funded by Trulyt Technologies Pte. Ltd.", "pt": "Uma forma de distinguir um objeto autêntico de uma cópia com uma só fotografia. Financiado pela Trulyt Technologies Pte. Ltd.", "nl": "Een manier om met één foto een echt object van een kopie te onderscheiden. Gefinancierd door Trulyt Technologies Pte. Ltd.", "de": "Eine Möglichkeit, mit einem einzigen Foto ein echtes Objekt von einer Kopie zu unterscheiden. Finanziert von Trulyt Technologies Pte. Ltd.", "fr": "Un moyen de distinguer un objet authentique d’une copie avec une seule photo. Financé par Trulyt Technologies Pte. Ltd.", "it": "Un modo per distinguere un oggetto autentico da una copia con una sola foto. Finanziato da Trulyt Technologies Pte. Ltd.", "es": "Una forma de distinguir un objeto auténtico de una copia con una sola foto. Financiado por Trulyt Technologies Pte. Ltd."}},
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
      story: {"problem": {"en": "Product identification and anti-counterfeiting, and civil-document authentication, checkable with common devices such as smartphones.", "pt": "Identificação de produtos e combate à contrafação, e autenticação de documentos civis, verificáveis com dispositivos comuns como smartphones.", "nl": "Productidentificatie en namaakbestrijding, en authenticatie van burgerlijke documenten, controleerbaar met gewone apparaten zoals smartphones.", "de": "Produktidentifikation und Fälschungsschutz sowie Authentifizierung ziviler Dokumente, überprüfbar mit gängigen Geräten wie Smartphones.", "fr": "Identification de produits et lutte anticontrefaçon, ainsi qu’authentification de documents civils, vérifiables avec des appareils courants comme les smartphones.", "it": "Identificazione dei prodotti e anticontraffazione, e autenticazione dei documenti civili, verificabili con dispositivi comuni come gli smartphone.", "es": "Identificación de productos y lucha contra la falsificación, y autenticación de documentos civiles, verificables con dispositivos comunes como los smartphones."}, "complexity": {"en": "Two goals at once, and many kinds of physical elements (graphical codes, glitters, holograms, complex drawings) that an ordinary phone camera must validate.", "pt": "Dois objetivos em simultâneo e muitos tipos de elementos físicos (códigos gráficos, purpurinas, hologramas, desenhos complexos) que a câmara de um telemóvel comum tem de validar.", "nl": "Twee doelen tegelijk, en veel soorten fysieke elementen (grafische codes, glitters, hologrammen, complexe tekeningen) die een gewone telefooncamera moet valideren.", "de": "Zwei Ziele zugleich und viele Arten physischer Elemente (grafische Codes, Glitzer, Hologramme, komplexe Zeichnungen), die eine gewöhnliche Handykamera validieren muss.", "fr": "Deux objectifs à la fois, et de nombreux types d’éléments physiques (codes graphiques, paillettes, hologrammes, dessins complexes) qu’une caméra de téléphone ordinaire doit valider.", "it": "Due obiettivi insieme e molti tipi di elementi fisici (codici grafici, glitter, ologrammi, disegni complessi) che una normale fotocamera di telefono deve validare.", "es": "Dos objetivos a la vez y muchos tipos de elementos físicos (códigos gráficos, purpurinas, hologramas, dibujos complejos) que la cámara de un teléfono corriente debe validar."}, "ownership": {"en": "Work on the document side: advancing the CodeFace and TrustFace face images that carry encoded data.", "pt": "Trabalho na vertente dos documentos: evolução das imagens faciais CodeFace e TrustFace que transportam dados codificados.", "nl": "Werk aan de documentkant: verdere ontwikkeling van de CodeFace- en TrustFace-gezichtsbeelden die gecodeerde gegevens bevatten.", "de": "Arbeit auf der Dokumentenseite: Weiterentwicklung der CodeFace- und TrustFace-Gesichtsbilder, die codierte Daten tragen.", "fr": "Travail côté documents : faire progresser les images faciales CodeFace et TrustFace qui portent des données encodées.", "it": "Lavoro sul fronte dei documenti: sviluppo delle immagini facciali CodeFace e TrustFace che contengono dati codificati.", "es": "Trabajo en la parte de documentos: avance de las imágenes faciales CodeFace y TrustFace que llevan datos codificados."}, "approach": {"en": "Visual identities made of graphical codes and unique physical elements (UniQode) for stamps, labels and documents, and face images with data encoded beyond the naked eye.", "pt": "Identidades visuais compostas por códigos gráficos e elementos físicos únicos (UniQode) para selos, etiquetas e documentos, e imagens faciais com dados codificados invisíveis a olho nu.", "nl": "Visuele identiteiten van grafische codes en unieke fysieke elementen (UniQode) voor zegels, labels en documenten, en gezichtsbeelden met gegevens die met het blote oog niet te zien zijn.", "de": "Visuelle Identitäten aus grafischen Codes und einzigartigen physischen Elementen (UniQode) für Siegel, Etiketten und Dokumente sowie Gesichtsbilder mit Daten, die mit bloßem Auge nicht sichtbar sind.", "fr": "Des identités visuelles composées de codes graphiques et d’éléments physiques uniques (UniQode) pour les timbres, étiquettes et documents, et des images faciales avec des données encodées invisibles à l’œil nu.", "it": "Identità visive fatte di codici grafici ed elementi fisici unici (UniQode) per sigilli, etichette e documenti, e immagini facciali con dati codificati invisibili a occhio nudo.", "es": "Identidades visuales formadas por códigos gráficos y elementos físicos únicos (UniQode) para sellos, etiquetas y documentos, e imágenes faciales con datos codificados invisibles a simple vista."}, "obstacles": {"en": "Phone cameras vary widely, so codes that decode in the lab can fail in everyday conditions.", "pt": "As câmaras dos telemóveis variam muito, pelo que códigos que se descodificam no laboratório podem falhar em condições do dia a dia.", "nl": "Telefooncamera’s verschillen sterk, dus codes die in het lab worden gedecodeerd, kunnen in alledaagse omstandigheden falen.", "de": "Handykameras unterscheiden sich stark, daher können Codes, die im Labor dekodiert werden, unter Alltagsbedingungen versagen.", "fr": "Les caméras de téléphone varient beaucoup, si bien que des codes décodés en laboratoire peuvent échouer dans des conditions courantes.", "it": "Le fotocamere dei telefoni variano molto, quindi codici che si decodificano in laboratorio possono fallire nelle condizioni di tutti i giorni.", "es": "Las cámaras de los teléfonos varían mucho, así que códigos que se decodifican en el laboratorio pueden fallar en condiciones cotidianas."}, "persistence": {"en": "Validated the technology with commonly available devices instead of lab equipment.", "pt": "Validei a tecnologia com dispositivos comuns em vez de equipamento de laboratório.", "nl": "Valideerde de technologie met algemeen verkrijgbare apparaten in plaats van laboratoriumapparatuur.", "de": "Validierung der Technologie mit handelsüblichen Geräten statt Laborausrüstung.", "fr": "Validation de la technologie avec des appareils courants plutôt qu’avec du matériel de laboratoire.", "it": "Ho validato la tecnologia con dispositivi di uso comune anziché con attrezzature di laboratorio.", "es": "Validé la tecnología con dispositivos de uso común en lugar de equipos de laboratorio."}, "outcome": {"en": "Visual identities and face images that a smartphone can decode and validate, in partnership with INCM.", "pt": "Identidades visuais e imagens faciais que um smartphone consegue descodificar e validar, em parceria com a INCM.", "nl": "Visuele identiteiten en gezichtsbeelden die een smartphone kan decoderen en valideren, in samenwerking met INCM.", "de": "Visuelle Identitäten und Gesichtsbilder, die ein Smartphone dekodieren und validieren kann, in Partnerschaft mit INCM.", "fr": "Des identités visuelles et des images faciales qu’un smartphone peut décoder et valider, en partenariat avec l’INCM.", "it": "Identità visive e immagini facciali che uno smartphone può decodificare e validare, in collaborazione con INCM.", "es": "Identidades visuales e imágenes faciales que un smartphone puede decodificar y validar, en colaboración con la INCM."}},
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
      story: {"problem": {"en": "Test and improve INCM's facial-image tools for ID and travel documents.", "pt": "Testar e melhorar as ferramentas de imagem facial da INCM para documentos de identificação e de viagem.", "nl": "De gezichtsbeeldtools van INCM voor identiteits- en reisdocumenten testen en verbeteren.", "de": "Die Gesichtsbild-Werkzeuge von INCM für Ausweis- und Reisedokumente testen und verbessern.", "fr": "Tester et améliorer les outils d’image faciale de l’INCM pour les pièces d’identité et les documents de voyage.", "it": "Testare e migliorare gli strumenti di immagine facciale di INCM per documenti d’identità e di viaggio.", "es": "Probar y mejorar las herramientas de imagen facial de la INCM para documentos de identidad y de viaje."}, "complexity": {"en": "Medium and low quality enrollment cameras, international photo requirements, 1:1 and 1:n recognition and liveness detection, all in one pipeline.", "pt": "Câmaras de registo de qualidade média e baixa, requisitos fotográficos internacionais, reconhecimento 1:1 e 1:n e deteção de vivacidade, tudo num único pipeline.", "nl": "Registratiecamera’s van middelmatige en lage kwaliteit, internationale fotovereisten, 1:1- en 1:n-herkenning en liveness-detectie, alles in één pipeline.", "de": "Erfassungskameras mittlerer und niedriger Qualität, internationale Fotoanforderungen, 1:1- und 1:n-Erkennung und Lebenderkennung, alles in einer Pipeline.", "fr": "Caméras d’enrôlement de qualité moyenne et faible, exigences photo internationales, reconnaissance 1:1 et 1:n et détection du vivant, le tout dans un seul pipeline.", "it": "Fotocamere di acquisizione di qualità media e bassa, requisiti fotografici internazionali, riconoscimento 1:1 e 1:n e liveness detection, tutto in un’unica pipeline.", "es": "Cámaras de registro de calidad media y baja, requisitos fotográficos internacionales, reconocimiento 1:1 y 1:n y detección de vida, todo en un único pipeline."}, "ownership": {"en": "Testing and improving the face-recognition tools at ISR-Coimbra.", "pt": "Teste e melhoria das ferramentas de reconhecimento facial no ISR-Coimbra.", "nl": "Testen en verbeteren van de gezichtsherkenningstools bij ISR-Coimbra.", "de": "Test und Verbesserung der Gesichtserkennungswerkzeuge am ISR-Coimbra.", "fr": "Test et amélioration des outils de reconnaissance faciale à l’ISR-Coimbra.", "it": "Test e miglioramento degli strumenti di riconoscimento facciale presso l’ISR-Coimbra.", "es": "Prueba y mejora de las herramientas de reconocimiento facial en el ISR-Coimbra."}, "approach": {"en": "Exhaustive test batteries covering foreground/background segmentation, photo compliance, feature-vector face recognition and liveness detection.", "pt": "Baterias de testes exaustivas que cobrem a segmentação primeiro plano/fundo, a conformidade fotográfica, o reconhecimento facial por vetores de características e a deteção de vivacidade.", "nl": "Uitputtende testbatterijen voor voorgrond/achtergrondsegmentatie, fotoconformiteit, gezichtsherkenning met kenmerkvectoren en liveness-detectie.", "de": "Umfassende Testreihen zu Vordergrund/Hintergrund-Segmentierung, Fotokonformität, Gesichtserkennung mit Merkmalsvektoren und Lebenderkennung.", "fr": "Des batteries de tests exhaustives couvrant la segmentation premier plan/arrière-plan, la conformité des photos, la reconnaissance faciale par vecteurs de caractéristiques et la détection du vivant.", "it": "Batterie di test esaustive su segmentazione primo piano/sfondo, conformità delle foto, riconoscimento facciale con vettori di caratteristiche e liveness detection.", "es": "Baterías de pruebas exhaustivas que cubren la segmentación primer plano/fondo, la conformidad de las fotos, el reconocimiento facial por vectores de características y la detección de vida."}, "obstacles": {"en": "Low-quality enrollment images and fraudulent artifacts made recognition and compliance checks unreliable.", "pt": "Imagens de registo de baixa qualidade e artefactos fraudulentos tornavam pouco fiáveis o reconhecimento e as verificações de conformidade.", "nl": "Registratiebeelden van lage kwaliteit en frauduleuze artefacten maakten herkenning en conformiteitscontroles onbetrouwbaar.", "de": "Erfassungsbilder geringer Qualität und betrügerische Artefakte machten Erkennung und Konformitätsprüfungen unzuverlässig.", "fr": "Des images d’enrôlement de faible qualité et des artefacts frauduleux rendaient la reconnaissance et les contrôles de conformité peu fiables.", "it": "Immagini di acquisizione di bassa qualità e artefatti fraudolenti rendevano inaffidabili il riconoscimento e i controlli di conformità.", "es": "Las imágenes de registro de baja calidad y los artefactos fraudulentos hacían poco fiables el reconocimiento y las comprobaciones de conformidad."}, "persistence": {"en": "Ran the test batteries across every part of the pipeline and fed the results back into the algorithms.", "pt": "Executei as baterias de testes em todas as partes do pipeline e devolvi os resultados aos algoritmos.", "nl": "Voerde de testbatterijen uit op elk onderdeel van de pipeline en koppelde de resultaten terug naar de algoritmen.", "de": "Durchführung der Testreihen über alle Teile der Pipeline und Rückführung der Ergebnisse in die Algorithmen.", "fr": "Exécution des batteries de tests sur chaque partie du pipeline et réinjection des résultats dans les algorithmes.", "it": "Ho eseguito le batterie di test su ogni parte della pipeline e ho riportato i risultati negli algoritmi.", "es": "Ejecuté las baterías de pruebas en cada parte del pipeline y apliqué los resultados a los algoritmos."}, "outcome": {"en": "The resulting algorithms, integrating ISR-UC technology, were implemented by INCM.", "pt": "Os algoritmos resultantes, que integram tecnologia do ISR-UC, foram implementados pela INCM.", "nl": "De resulterende algoritmen, met technologie van ISR-UC, werden door INCM geïmplementeerd.", "de": "Die daraus entstandenen Algorithmen mit ISR-UC-Technologie wurden von INCM implementiert.", "fr": "Les algorithmes obtenus, intégrant la technologie de l’ISR-UC, ont été mis en œuvre par l’INCM.", "it": "Gli algoritmi risultanti, che integrano tecnologia dell’ISR-UC, sono stati implementati da INCM.", "es": "Los algoritmos resultantes, que integran tecnología del ISR-UC, fueron implementados por la INCM."}},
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
      story: {"problem": {"en": "Let visitors ask about my CV, projects and blog, and answer only from the website's own content, linked to the exact section.", "pt": "Permitir que os visitantes façam perguntas sobre o meu CV, projetos e blogue, e responder apenas com o conteúdo do próprio site, com ligação à secção exata.", "nl": "Bezoekers vragen laten stellen over mijn cv, projecten en blog, en alleen antwoorden vanuit de eigen inhoud van de website, met een link naar de exacte sectie.", "de": "Besucher Fragen zu meinem Lebenslauf, meinen Projekten und meinem Blog stellen lassen und nur aus den eigenen Inhalten der Website antworten, mit Link zum genauen Abschnitt.", "fr": "Permettre aux visiteurs de poser des questions sur mon CV, mes projets et mon blog, et répondre uniquement à partir du contenu du site, avec un lien vers la section exacte.", "it": "Permettere ai visitatori di fare domande sul mio CV, sui progetti e sul blog, e rispondere solo con i contenuti del sito, con un link alla sezione esatta.", "es": "Permitir que los visitantes pregunten por mi CV, mis proyectos y mi blog, y responder solo con el contenido del propio sitio, enlazado a la sección exacta."}, "complexity": {"en": "Free hosting without a GPU, questions in many languages, and no made-up answers.", "pt": "Alojamento gratuito sem GPU, perguntas em muitas línguas e nenhuma resposta inventada.", "nl": "Gratis hosting zonder GPU, vragen in veel talen en geen verzonnen antwoorden.", "de": "Kostenloses Hosting ohne GPU, Fragen in vielen Sprachen und keine erfundenen Antworten.", "fr": "Hébergement gratuit sans GPU, questions dans de nombreuses langues, et aucune réponse inventée.", "it": "Hosting gratuito senza GPU, domande in molte lingue e nessuna risposta inventata.", "es": "Alojamiento gratuito sin GPU, preguntas en muchos idiomas y ninguna respuesta inventada."}, "ownership": {"en": "Personal project: designed and built all of it, from the index to the chat on every page.", "pt": "Projeto pessoal: concebi e construí tudo, do índice ao chat em cada página.", "nl": "Persoonlijk project: alles ontworpen en gebouwd, van de index tot de chat op elke pagina.", "de": "Persönliches Projekt: alles konzipiert und gebaut, vom Index bis zum Chat auf jeder Seite.", "fr": "Projet personnel : conçu et réalisé de bout en bout, de l’index au chat sur chaque page.", "it": "Progetto personale: ho progettato e realizzato tutto, dall’indice alla chat su ogni pagina.", "es": "Proyecto personal: lo diseñé y construí todo, desde el índice hasta el chat de cada página."}, "approach": {"en": "Hybrid RAG: chunks in SQLite with FTS5/BM25 and sqlite-vec embeddings, merged with Reciprocal Rank Fusion; Qwen3 1.7B or BitNet 2B writes the answer with llama.cpp on CPU.", "pt": "RAG híbrido: fragmentos em SQLite com FTS5/BM25 e embeddings sqlite-vec, combinados com Reciprocal Rank Fusion; o Qwen3 1.7B ou o BitNet 2B escreve a resposta com llama.cpp em CPU.", "nl": "Hybride RAG: chunks in SQLite met FTS5/BM25 en sqlite-vec-embeddings, samengevoegd met Reciprocal Rank Fusion; Qwen3 1.7B of BitNet 2B schrijft het antwoord met llama.cpp op CPU.", "de": "Hybrides RAG: Chunks in SQLite mit FTS5/BM25 und sqlite-vec-Embeddings, zusammengeführt mit Reciprocal Rank Fusion; Qwen3 1.7B oder BitNet 2B schreibt die Antwort mit llama.cpp auf der CPU.", "fr": "RAG hybride : fragments dans SQLite avec FTS5/BM25 et embeddings sqlite-vec, fusionnés par Reciprocal Rank Fusion ; Qwen3 1.7B ou BitNet 2B rédige la réponse avec llama.cpp sur CPU.", "it": "RAG ibrido: chunk in SQLite con FTS5/BM25 ed embedding sqlite-vec, uniti con Reciprocal Rank Fusion; Qwen3 1.7B o BitNet 2B scrive la risposta con llama.cpp su CPU.", "es": "RAG híbrido: fragmentos en SQLite con FTS5/BM25 y embeddings de sqlite-vec, combinados con Reciprocal Rank Fusion; Qwen3 1.7B o BitNet 2B redacta la respuesta con llama.cpp en CPU."}, "obstacles": {"en": "Off-topic questions still returned weak matches that a model would turn into a guess, and a free CPU Space can be slow or unavailable.", "pt": "Perguntas fora do tema continuavam a devolver correspondências fracas que um modelo transformaria num palpite, e um Space gratuito em CPU pode ser lento ou estar indisponível.", "nl": "Vragen buiten het onderwerp leverden nog steeds zwakke matches op die een model in een gok zou omzetten, en een gratis CPU-Space kan traag of onbereikbaar zijn.", "de": "Themenfremde Fragen lieferten trotzdem schwache Treffer, die ein Modell zu einer Vermutung gemacht hätte, und ein kostenloser CPU-Space kann langsam oder nicht verfügbar sein.", "fr": "Les questions hors sujet renvoyaient encore des correspondances faibles qu’un modèle aurait transformées en supposition, et un Space CPU gratuit peut être lent ou indisponible.", "it": "Le domande fuori tema restituivano comunque corrispondenze deboli che un modello avrebbe trasformato in un’ipotesi, e uno Space CPU gratuito può essere lento o non disponibile.", "es": "Las preguntas fuera de tema seguían devolviendo coincidencias débiles que un modelo convertiría en una conjetura, y un Space gratuito en CPU puede ser lento o no estar disponible."}, "persistence": {"en": "Added a relevance check that answers \"not found\", and a fallback that shows the passages when the model is down.", "pt": "Acrescentei uma verificação de relevância que responde «não encontrado» e uma alternativa que mostra os excertos quando o modelo está em baixo.", "nl": "Voegde een relevantiecontrole toe die “niet gevonden” antwoordt, en een terugvaloptie die de passages toont als het model niet werkt.", "de": "Ergänzung einer Relevanzprüfung, die „nicht gefunden“ antwortet, sowie eines Fallbacks, der die Passagen zeigt, wenn das Modell ausfällt.", "fr": "Ajout d’un contrôle de pertinence qui répond « introuvable », et d’une solution de repli qui affiche les passages quand le modèle est indisponible.", "it": "Ho aggiunto un controllo di pertinenza che risponde «non trovato» e un fallback che mostra i passaggi quando il modello non è disponibile.", "es": "Añadí una comprobación de relevancia que responde «no encontrado» y una alternativa que muestra los pasajes cuando el modelo no está disponible."}, "outcome": {"en": "An assistant on every page that costs nothing to host; the AI Twin page shows each step live, and the index rebuilds automatically after each change.", "pt": "Um assistente em cada página que não custa nada a alojar; a página AI Twin mostra cada passo em direto, e o índice é reconstruído automaticamente após cada alteração.", "nl": "Een assistent op elke pagina die niets kost om te hosten; de AI Twin-pagina toont elke stap live, en de index wordt na elke wijziging automatisch opnieuw opgebouwd.", "de": "Ein Assistent auf jeder Seite, dessen Hosting nichts kostet; die AI Twin-Seite zeigt jeden Schritt live, und der Index wird nach jeder Änderung automatisch neu aufgebaut.", "fr": "Un assistant sur chaque page qui ne coûte rien à héberger ; la page AI Twin montre chaque étape en direct, et l’index se reconstruit automatiquement après chaque modification.", "it": "Un assistente su ogni pagina che non costa nulla da ospitare; la pagina AI Twin mostra ogni passo dal vivo e l’indice si ricostruisce automaticamente dopo ogni modifica.", "es": "Un asistente en cada página cuyo alojamiento no cuesta nada; la página AI Twin muestra cada paso en directo y el índice se reconstruye automáticamente tras cada cambio."}},
      descriptionHtml: '<p><strong>T-801</strong> is the AI assistant that lives on this website: the round button in the bottom-right corner of every page, and the full chat on the AI Twin page. It answers questions about my CV, projects and blog <strong>only from the website\'s own content</strong>, and every answer links back to the exact page section it came from.</p>' +
        '<p>It is a <strong>hybrid RAG</strong> (retrieval-augmented generation) system. An indexing step reads the site\'s pages, cleans them and splits them into overlapping chunks, then stores them in one SQLite file twice: in an <strong>FTS5</strong> full-text index for keyword search with BM25, and as multilingual sentence embeddings in <strong>sqlite-vec</strong> for semantic search. For each question both searches run, their rankings are merged with <strong>Reciprocal Rank Fusion</strong>, and a relevance check drops weak matches, so off-topic questions get a polite \"not found\" instead of a guess. Questions about me search the CV and projects first.</p>' +
        '<p>Before any search, an <strong>intent router</strong> decides whether the website is needed at all (rules, then similarity to example sentences, then optionally the language model), so greetings and questions about T-801 itself are answered at once, and follow-up questions such as \"where did he study?\" are understood from the conversation: an <strong>Intent-Aware Adaptive Hybrid RAG</strong> assistant.</p>' +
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
      story: {"problem": {"en": "Turn T-801 into an installable assistant that works with your own files, the web and local models.", "pt": "Transformar o T-801 num assistente instalável que trabalha com os seus próprios ficheiros, a web e modelos locais.", "nl": "T-801 omzetten in een installeerbare assistent die werkt met je eigen bestanden, het web en lokale modellen.", "de": "T-801 zu einem installierbaren Assistenten machen, der mit eigenen Dateien, dem Web und lokalen Modellen arbeitet.", "fr": "Transformer T-801 en assistant installable qui fonctionne avec vos propres fichiers, le web et des modèles locaux.", "it": "Trasformare T-801 in un assistente installabile che lavora con i propri file, il web e modelli locali.", "es": "Convertir T-801 en un asistente instalable que trabaja con tus propios archivos, la web y modelos locales."}, "complexity": {"en": "Many file types, several platforms, many model back-ends, and actions such as mail and calendar that must stay safe.", "pt": "Muitos tipos de ficheiro, várias plataformas, muitos back-ends de modelos e ações como correio e calendário que têm de se manter seguras.", "nl": "Veel bestandstypen, meerdere platforms, veel model-back-ends en acties zoals mail en agenda die veilig moeten blijven.", "de": "Viele Dateitypen, mehrere Plattformen, viele Modell-Backends und Aktionen wie Mail und Kalender, die sicher bleiben müssen.", "fr": "De nombreux types de fichiers, plusieurs plateformes, de nombreux back-ends de modèles, et des actions comme le courriel et l’agenda qui doivent rester sûres.", "it": "Molti tipi di file, diverse piattaforme, molti back-end di modelli e azioni come posta e calendario che devono restare sicure.", "es": "Muchos tipos de archivo, varias plataformas, muchos back-ends de modelos y acciones como el correo y el calendario que deben seguir siendo seguras."}, "ownership": {"en": "Personal project: designed and built the app.", "pt": "Projeto pessoal: concebi e construí a aplicação.", "nl": "Persoonlijk project: de app ontworpen en gebouwd.", "de": "Persönliches Projekt: App konzipiert und gebaut.", "fr": "Projet personnel : conception et réalisation de l’application.", "it": "Progetto personale: ho progettato e realizzato l’app.", "es": "Proyecto personal: diseñé y construí la aplicación."}, "approach": {"en": "An Active RAG agent: a local SQLite knowledge base with multilingual embeddings and SQL tables, and an intent router to direct model work, the RAG agent or tool agents.", "pt": "Um agente de Active RAG: uma base de conhecimento SQLite local com embeddings multilingues e tabelas SQL, e um router de intenções que encaminha para o trabalho do modelo, o agente RAG ou agentes de ferramentas.", "nl": "Een Active RAG-agent: een lokale SQLite-kennisbank met meertalige embeddings en SQL-tabellen, en een intentierouter die doorstuurt naar modelwerk, de RAG-agent of toolagents.", "de": "Ein Active-RAG-Agent: eine lokale SQLite-Wissensbasis mit mehrsprachigen Embeddings und SQL-Tabellen sowie ein Intent-Router, der an Modellarbeit, den RAG-Agenten oder Tool-Agenten weiterleitet.", "fr": "Un agent Active RAG : une base de connaissances SQLite locale avec des embeddings multilingues et des tables SQL, et un routeur d’intentions qui oriente vers le travail du modèle, l’agent RAG ou des agents outils.", "it": "Un agente Active RAG: una knowledge base SQLite locale con embedding multilingue e tabelle SQL, e un router di intenti che indirizza al lavoro del modello, all’agente RAG o agli agenti strumento.", "es": "Un agente de Active RAG: una base de conocimiento SQLite local con embeddings multilingües y tablas SQL, y un enrutador de intenciones que dirige al trabajo del modelo, al agente RAG o a agentes de herramientas."}, "obstacles": {"en": "Local knowledge alone was not enough for many questions.", "pt": "O conhecimento local, por si só, não bastava para muitas perguntas.", "nl": "Lokale kennis alleen was voor veel vragen niet genoeg.", "de": "Lokales Wissen allein reichte für viele Fragen nicht aus.", "fr": "Les connaissances locales seules ne suffisaient pas pour de nombreuses questions.", "it": "La sola conoscenza locale non bastava per molte domande.", "es": "El conocimiento local por sí solo no bastaba para muchas preguntas."}, "persistence": {"en": "The agent rewrites the question, searches the web, device files, MCP servers and tables (text-to-SQL), ranks all sources together and checks its own answer.", "pt": "O agente reformula a pergunta, pesquisa na web, nos ficheiros do dispositivo, em servidores MCP e em tabelas (text-to-SQL), ordena todas as fontes em conjunto e verifica a sua própria resposta.", "nl": "De agent herformuleert de vraag, doorzoekt het web, bestanden op het apparaat, MCP-servers en tabellen (text-to-SQL), rangschikt alle bronnen samen en controleert zijn eigen antwoord.", "de": "Der Agent formuliert die Frage um, durchsucht das Web, Gerätedateien, MCP-Server und Tabellen (text-to-SQL), ordnet alle Quellen gemeinsam und prüft seine eigene Antwort.", "fr": "L’agent reformule la question, cherche sur le web, dans les fichiers de l’appareil, les serveurs MCP et les tables (text-to-SQL), classe toutes les sources ensemble et vérifie sa propre réponse.", "it": "L’agente riformula la domanda, cerca sul web, nei file del dispositivo, nei server MCP e nelle tabelle (text-to-SQL), ordina tutte le fonti insieme e verifica la propria risposta.", "es": "El agente reformula la pregunta, busca en la web, en los archivos del dispositivo, en servidores MCP y en tablas (text-to-SQL), clasifica todas las fuentes juntas y comprueba su propia respuesta."}, "outcome": {"en": "Apps for macOS and iPhone, with Linux, Windows and Android from the same code; anything that sends or deletes waits for approval.", "pt": "Aplicações para macOS e iPhone, com Linux, Windows e Android a partir do mesmo código; tudo o que envia ou elimina aguarda aprovação.", "nl": "Apps voor macOS en iPhone, met Linux, Windows en Android uit dezelfde code; alles wat verstuurt of verwijdert, wacht op goedkeuring.", "de": "Apps für macOS und iPhone, dazu Linux, Windows und Android aus demselben Code; alles, was sendet oder löscht, wartet auf Freigabe.", "fr": "Des applications pour macOS et iPhone, avec Linux, Windows et Android à partir du même code ; tout ce qui envoie ou supprime attend une approbation.", "it": "App per macOS e iPhone, con Linux, Windows e Android dallo stesso codice; tutto ciò che invia o elimina attende l’approvazione.", "es": "Aplicaciones para macOS e iPhone, con Linux, Windows y Android desde el mismo código; todo lo que envía o elimina espera aprobación."}},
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
      story: {"problem": {"en": "Follow each paper end to end (venue, deadline, tasks, rebuttal) and keep the papers I read in one library.", "pt": "Acompanhar cada artigo do início ao fim (local de publicação, prazo, tarefas, rebuttal) e manter os artigos que leio numa só biblioteca.", "nl": "Elk paper van begin tot eind volgen (venue, deadline, taken, rebuttal) en de papers die ik lees in één bibliotheek bewaren.", "de": "Jedes Paper von Anfang bis Ende verfolgen (Publikationsort, Deadline, Aufgaben, Rebuttal) und gelesene Papers in einer Bibliothek sammeln.", "fr": "Suivre chaque article de bout en bout (lieu de publication, échéance, tâches, rebuttal) et réunir les articles que je lis dans une seule bibliothèque.", "it": "Seguire ogni articolo dall’inizio alla fine (sede di pubblicazione, scadenza, attività, rebuttal) e tenere gli articoli che leggo in un’unica libreria.", "es": "Seguir cada artículo de principio a fin (lugar de publicación, plazo, tareas, rebuttal) y reunir los artículos que leo en una sola biblioteca."}, "complexity": {"en": "Three platforms with different UI toolkits, kept in step as separate codebases.", "pt": "Três plataformas com toolkits de interface diferentes, mantidas em sintonia como bases de código separadas.", "nl": "Drie platforms met verschillende UI-toolkits, gelijk gehouden als aparte codebases.", "de": "Drei Plattformen mit unterschiedlichen UI-Toolkits, als getrennte Codebasen synchron gehalten.", "fr": "Trois plateformes aux toolkits d’interface différents, maintenues en phase comme bases de code séparées.", "it": "Tre piattaforme con toolkit di interfaccia diversi, mantenute allineate come codebase separate.", "es": "Tres plataformas con toolkits de interfaz distintos, mantenidas a la par como bases de código separadas."}, "ownership": {"en": "Personal project: designed and built every version.", "pt": "Projeto pessoal: concebi e construí todas as versões.", "nl": "Persoonlijk project: elke versie ontworpen en gebouwd.", "de": "Persönliches Projekt: jede Version konzipiert und gebaut.", "fr": "Projet personnel : conception et réalisation de chaque version.", "it": "Progetto personale: ho progettato e realizzato ogni versione.", "es": "Proyecto personal: diseñé y construí cada versión."}, "approach": {"en": "A native macOS app (SwiftUI/AppKit), a GTK4/libadwaita and Python rewrite for Linux, and a browser extension for editing LaTeX with a local compile server.", "pt": "Uma aplicação nativa para macOS (SwiftUI/AppKit), uma reescrita em GTK4/libadwaita e Python para Linux, e uma extensão de navegador para editar LaTeX com um servidor de compilação local.", "nl": "Een native macOS-app (SwiftUI/AppKit), een herschrijving in GTK4/libadwaita en Python voor Linux, en een browserextensie om LaTeX te bewerken met een lokale compileerserver.", "de": "Eine native macOS-App (SwiftUI/AppKit), eine Neufassung mit GTK4/libadwaita und Python für Linux und eine Browsererweiterung zum Bearbeiten von LaTeX mit lokalem Kompilierserver.", "fr": "Une application macOS native (SwiftUI/AppKit), une réécriture en GTK4/libadwaita et Python pour Linux, et une extension de navigateur pour éditer du LaTeX avec un serveur de compilation local.", "it": "Un’app nativa per macOS (SwiftUI/AppKit), una riscrittura in GTK4/libadwaita e Python per Linux e un’estensione del browser per modificare LaTeX con un server di compilazione locale.", "es": "Una aplicación nativa para macOS (SwiftUI/AppKit), una reescritura en GTK4/libadwaita y Python para Linux, y una extensión de navegador para editar LaTeX con un servidor de compilación local."}, "obstacles": {"en": "A macOS-only app could not follow the writing onto Linux or into the browser.", "pt": "Uma aplicação só para macOS não conseguia acompanhar a escrita no Linux nem no navegador.", "nl": "Een app die alleen op macOS draaide, kon het schrijven niet volgen naar Linux of de browser.", "de": "Eine reine macOS-App konnte dem Schreiben nicht auf Linux oder in den Browser folgen.", "fr": "Une application limitée à macOS ne pouvait pas suivre l’écriture sous Linux ni dans le navigateur.", "it": "Un’app solo per macOS non poteva seguire la scrittura su Linux o nel browser.", "es": "Una aplicación solo para macOS no podía seguir la escritura en Linux ni en el navegador."}, "persistence": {"en": "Rewrote it for Linux and added a lightweight browser extension, keeping all versions in sync.", "pt": "Reescrevi-a para Linux e acrescentei uma extensão de navegador leve, mantendo todas as versões sincronizadas.", "nl": "Herschreef haar voor Linux en voegde een lichte browserextensie toe, met alle versies synchroon.", "de": "Neufassung für Linux und eine schlanke Browsererweiterung, wobei alle Versionen synchron bleiben.", "fr": "Réécriture pour Linux et ajout d’une extension de navigateur légère, en gardant toutes les versions synchronisées.", "it": "L’ho riscritta per Linux e ho aggiunto un’estensione del browser leggera, mantenendo sincronizzate tutte le versioni.", "es": "La reescribí para Linux y añadí una extensión de navegador ligera, manteniendo todas las versiones sincronizadas."}, "outcome": {"en": "One place for projects, submissions and papers, with a local AI assistant running on your own machine.", "pt": "Um só lugar para projetos, submissões e artigos, com um assistente de IA local a correr na sua própria máquina.", "nl": "Eén plek voor projecten, inzendingen en papers, met een lokale AI-assistent die op je eigen machine draait.", "de": "Ein Ort für Projekte, Einreichungen und Papers, mit einem lokalen KI-Assistenten, der auf dem eigenen Rechner läuft.", "fr": "Un seul endroit pour les projets, les soumissions et les articles, avec un assistant IA local qui tourne sur votre propre machine.", "it": "Un unico posto per progetti, invii e articoli, con un assistente IA locale che gira sulla propria macchina.", "es": "Un único lugar para proyectos, envíos y artículos, con un asistente de IA local que funciona en tu propio equipo."}},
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
      story: {"problem": {"en": "A local LaTeX writing workspace with AI help, so projects stay on your own computer.", "pt": "Um espaço de escrita LaTeX local com ajuda de IA, para que os projetos fiquem no seu próprio computador.", "nl": "Een lokale LaTeX-schrijfomgeving met AI-hulp, zodat projecten op je eigen computer blijven.", "de": "Ein lokaler LaTeX-Schreibarbeitsplatz mit KI-Unterstützung, damit Projekte auf dem eigenen Computer bleiben.", "fr": "Un espace de rédaction LaTeX local avec l’aide de l’IA, pour que les projets restent sur votre propre ordinateur.", "it": "Uno spazio di scrittura LaTeX locale con l’aiuto dell’IA, così i progetti restano sul proprio computer.", "es": "Un espacio de escritura LaTeX local con ayuda de IA, para que los proyectos se queden en tu propio ordenador."}, "complexity": {"en": "Five LaTeX engines, source-to-PDF sync, collaboration, and AI that can run on the device or in the cloud.", "pt": "Cinco motores LaTeX, sincronização entre código-fonte e PDF, colaboração e IA que pode correr no dispositivo ou na nuvem.", "nl": "Vijf LaTeX-engines, synchronisatie tussen bron en PDF, samenwerking en AI die op het apparaat of in de cloud kan draaien.", "de": "Fünf LaTeX-Engines, Synchronisierung zwischen Quelltext und PDF, Zusammenarbeit und KI, die auf dem Gerät oder in der Cloud laufen kann.", "fr": "Cinq moteurs LaTeX, synchronisation source-PDF, collaboration, et une IA qui peut tourner sur l’appareil ou dans le cloud.", "it": "Cinque motori LaTeX, sincronizzazione tra sorgente e PDF, collaborazione e IA che può girare sul dispositivo o nel cloud.", "es": "Cinco motores LaTeX, sincronización entre código fuente y PDF, colaboración e IA que puede ejecutarse en el dispositivo o en la nube."}, "ownership": {"en": "Personal project, built on the open-source OpenPrism project.", "pt": "Projeto pessoal, construído sobre o projeto open source OpenPrism.", "nl": "Persoonlijk project, gebouwd op het opensourceproject OpenPrism.", "de": "Persönliches Projekt, aufgebaut auf dem Open-Source-Projekt OpenPrism.", "fr": "Projet personnel, construit sur le projet open source OpenPrism.", "it": "Progetto personale, basato sul progetto open source OpenPrism.", "es": "Proyecto personal, construido sobre el proyecto de código abierto OpenPrism."}, "approach": {"en": "File tree, editor and live PDF side by side, with SyncTeX, conference templates, arXiv import and on-device AI through llama.cpp, Apple Intelligence or Ollama.", "pt": "Árvore de ficheiros, editor e PDF em direto lado a lado, com SyncTeX, modelos de conferências, importação do arXiv e IA no dispositivo através de llama.cpp, Apple Intelligence ou Ollama.", "nl": "Bestandsboom, editor en live PDF naast elkaar, met SyncTeX, conferentiesjablonen, arXiv-import en AI op het apparaat via llama.cpp, Apple Intelligence of Ollama.", "de": "Dateibaum, Editor und Live-PDF nebeneinander, mit SyncTeX, Konferenzvorlagen, arXiv-Import und KI auf dem Gerät über llama.cpp, Apple Intelligence oder Ollama.", "fr": "Arborescence de fichiers, éditeur et PDF en direct côte à côte, avec SyncTeX, modèles de conférences, import arXiv et IA sur l’appareil via llama.cpp, Apple Intelligence ou Ollama.", "it": "Albero dei file, editor e PDF in tempo reale affiancati, con SyncTeX, template per conferenze, importazione da arXiv e IA sul dispositivo tramite llama.cpp, Apple Intelligence o Ollama.", "es": "Árbol de archivos, editor y PDF en directo uno junto a otro, con SyncTeX, plantillas de congresos, importación desde arXiv e IA en el dispositivo mediante llama.cpp, Apple Intelligence u Ollama."}, "obstacles": {"en": "Recompiling lost the reader's place in the PDF, and cloud AI keys needed safe storage.", "pt": "Recompilar fazia o leitor perder a posição no PDF, e as chaves de IA na nuvem precisavam de armazenamento seguro.", "nl": "Bij opnieuw compileren raakte de lezer zijn plek in de PDF kwijt, en sleutels voor cloud-AI moesten veilig worden opgeslagen.", "de": "Beim Neukompilieren ging die Leseposition im PDF verloren, und Schlüssel für Cloud-KI brauchten eine sichere Speicherung.", "fr": "La recompilation faisait perdre au lecteur sa position dans le PDF, et les clés d’IA cloud devaient être stockées en sécurité.", "it": "La ricompilazione faceva perdere al lettore la posizione nel PDF, e le chiavi dell’IA cloud richiedevano un’archiviazione sicura.", "es": "Al recompilar se perdía la posición del lector en el PDF, y las claves de IA en la nube necesitaban un almacenamiento seguro."}, "persistence": {"en": "The PDF view stays in place across recompiles, credentials live in the macOS Keychain, and every save can be restored.", "pt": "A vista do PDF mantém a posição entre compilações, as credenciais ficam no macOS Keychain e cada gravação pode ser restaurada.", "nl": "De PDF-weergave blijft op zijn plek bij hercompilaties, inloggegevens staan in de macOS Keychain en elke opslag kan worden hersteld.", "de": "Die PDF-Ansicht bleibt beim Neukompilieren an ihrer Stelle, Zugangsdaten liegen im macOS Keychain, und jede Speicherung lässt sich wiederherstellen.", "fr": "La vue PDF reste en place d’une recompilation à l’autre, les identifiants sont dans le macOS Keychain, et chaque enregistrement peut être restauré.", "it": "La vista PDF resta al suo posto tra una ricompilazione e l’altra, le credenziali stanno nel macOS Keychain e ogni salvataggio può essere ripristinato.", "es": "La vista del PDF se mantiene en su sitio entre recompilaciones, las credenciales se guardan en el macOS Keychain y cada guardado se puede restaurar."}, "outcome": {"en": "Works on its own and as the second LaTeX editor inside Maziar, with shared projects, live cursors and cloud-folder mirroring.", "pt": "Funciona de forma autónoma e como o segundo editor LaTeX dentro do Maziar, com projetos partilhados, cursores em direto e espelhamento de pastas na nuvem.", "nl": "Werkt zelfstandig en als tweede LaTeX-editor binnen Maziar, met gedeelde projecten, live cursors en spiegeling van cloudmappen.", "de": "Funktioniert eigenständig und als zweiter LaTeX-Editor in Maziar, mit geteilten Projekten, Live-Cursorn und Spiegelung von Cloud-Ordnern.", "fr": "Fonctionne seul et comme second éditeur LaTeX dans Maziar, avec projets partagés, curseurs en direct et mise en miroir de dossiers cloud.", "it": "Funziona da solo e come secondo editor LaTeX dentro Maziar, con progetti condivisi, cursori in tempo reale e mirroring di cartelle cloud.", "es": "Funciona por sí solo y como segundo editor LaTeX dentro de Maziar, con proyectos compartidos, cursores en directo y réplica de carpetas en la nube."}},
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
      story: {"problem": {"en": "Fill in job applications and write tailored cover letters and CVs faster.", "pt": "Preencher candidaturas de emprego e escrever cartas de apresentação e CV personalizados mais depressa.", "nl": "Sollicitaties sneller invullen en sneller op maat gemaakte motivatiebrieven en cv’s schrijven.", "de": "Bewerbungen schneller ausfüllen und passgenaue Anschreiben und Lebensläufe schneller verfassen.", "fr": "Remplir des candidatures et rédiger plus vite des lettres de motivation et des CV sur mesure.", "it": "Compilare candidature e scrivere più velocemente lettere di presentazione e CV su misura.", "es": "Rellenar solicitudes de empleo y redactar más rápido cartas de presentación y CV a medida."}, "complexity": {"en": "Every job site has its own forms, across four browsers.", "pt": "Cada site de emprego tem os seus próprios formulários, em quatro navegadores.", "nl": "Elke vacaturesite heeft eigen formulieren, verspreid over vier browsers.", "de": "Jede Jobseite hat ihre eigenen Formulare, in vier Browsern.", "fr": "Chaque site d’emploi a ses propres formulaires, sur quatre navigateurs.", "it": "Ogni sito di lavoro ha i propri moduli, su quattro browser.", "es": "Cada web de empleo tiene sus propios formularios, en cuatro navegadores."}, "ownership": {"en": "Personal project: the browser extension and the Mac app.", "pt": "Projeto pessoal: a extensão de navegador e a aplicação para Mac.", "nl": "Persoonlijk project: de browserextensie en de Mac-app.", "de": "Persönliches Projekt: die Browsererweiterung und die Mac-App.", "fr": "Projet personnel : l’extension de navigateur et l’application Mac.", "it": "Progetto personale: l’estensione del browser e l’app per Mac.", "es": "Proyecto personal: la extensión de navegador y la aplicación para Mac."}, "approach": {"en": "A browser extension that fills forms with AI, plus a native SwiftUI Mac companion app.", "pt": "Uma extensão de navegador que preenche formulários com IA, mais uma aplicação complementar nativa para Mac em SwiftUI.", "nl": "Een browserextensie die formulieren met AI invult, plus een native begeleidende Mac-app in SwiftUI.", "de": "Eine Browsererweiterung, die Formulare mit KI ausfüllt, plus eine native SwiftUI-Begleit-App für den Mac.", "fr": "Une extension de navigateur qui remplit les formulaires avec l’IA, plus une application Mac compagnon native en SwiftUI.", "it": "Un’estensione del browser che compila i moduli con l’IA, più un’app companion nativa per Mac in SwiftUI.", "es": "Una extensión de navegador que rellena formularios con IA, más una aplicación complementaria nativa para Mac en SwiftUI."}, "obstacles": {"en": "A browser extension alone cannot handle local documents or command-line AI providers.", "pt": "Uma extensão de navegador, por si só, não consegue lidar com documentos locais nem com fornecedores de IA de linha de comandos.", "nl": "Een browserextensie alleen kan geen lokale documenten of AI-providers via de opdrachtregel aan.", "de": "Eine Browsererweiterung allein kann weder lokale Dokumente noch KI-Anbieter über die Kommandozeile handhaben.", "fr": "Une extension de navigateur seule ne peut pas gérer les documents locaux ni les fournisseurs d’IA en ligne de commande.", "it": "Un’estensione del browser da sola non può gestire documenti locali né provider di IA da riga di comando.", "es": "Una extensión de navegador por sí sola no puede manejar documentos locales ni proveedores de IA de línea de comandos."}, "persistence": {"en": "Added the Mac companion app, connected through a native messaging bridge.", "pt": "Acrescentei a aplicação complementar para Mac, ligada através de uma ponte de native messaging.", "nl": "Voegde de begeleidende Mac-app toe, verbonden via een native-messagingbrug.", "de": "Ergänzung der Mac-Begleit-App, verbunden über eine Native-Messaging-Brücke.", "fr": "Ajout de l’application Mac compagnon, reliée par un pont de messagerie native.", "it": "Ho aggiunto l’app companion per Mac, collegata tramite un bridge di native messaging.", "es": "Añadí la aplicación complementaria para Mac, conectada mediante un puente de mensajería nativa."}, "outcome": {"en": "Works in Chrome, Firefox, Safari and Orion, with richer local document handling on the Mac.", "pt": "Funciona no Chrome, Firefox, Safari e Orion, com um tratamento mais completo de documentos locais no Mac.", "nl": "Werkt in Chrome, Firefox, Safari en Orion, met uitgebreidere verwerking van lokale documenten op de Mac.", "de": "Funktioniert in Chrome, Firefox, Safari und Orion, mit umfassenderer Verarbeitung lokaler Dokumente auf dem Mac.", "fr": "Fonctionne dans Chrome, Firefox, Safari et Orion, avec une gestion plus riche des documents locaux sur Mac.", "it": "Funziona in Chrome, Firefox, Safari e Orion, con una gestione più ricca dei documenti locali sul Mac.", "es": "Funciona en Chrome, Firefox, Safari y Orion, con un manejo más completo de documentos locales en el Mac."}},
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
      story: {"problem": {"en": "Evaluate models that normally need physical print-and-camera testing, without printing every time.", "pt": "Avaliar modelos que normalmente exigem testes físicos de impressão e câmara, sem imprimir de cada vez.", "nl": "Modellen evalueren die normaal fysieke print-en-cameratests vereisen, zonder elke keer te printen.", "de": "Modelle evaluieren, die normalerweise physische Druck-und-Kamera-Tests erfordern, ohne jedes Mal zu drucken.", "fr": "Évaluer des modèles qui exigent normalement des tests physiques d’impression et de caméra, sans imprimer à chaque fois.", "it": "Valutare modelli che normalmente richiedono test fisici di stampa e fotocamera, senza stampare ogni volta.", "es": "Evaluar modelos que normalmente requieren pruebas físicas de impresión y cámara, sin imprimir cada vez."}, "complexity": {"en": "The damage depends on printers, cameras and lighting, and physical tests are slow and costly.", "pt": "Os danos dependem das impressoras, das câmaras e da iluminação, e os testes físicos são lentos e dispendiosos.", "nl": "De schade hangt af van printers, camera’s en belichting, en fysieke tests zijn traag en duur.", "de": "Die Schäden hängen von Druckern, Kameras und Beleuchtung ab, und physische Tests sind langsam und teuer.", "fr": "Les dégradations dépendent des imprimantes, des caméras et de l’éclairage, et les tests physiques sont lents et coûteux.", "it": "Il degrado dipende da stampanti, fotocamere e illuminazione, e i test fisici sono lenti e costosi.", "es": "El daño depende de las impresoras, las cámaras y la iluminación, y las pruebas físicas son lentas y costosas."}, "ownership": {"en": "Personal project.", "pt": "Projeto pessoal.", "nl": "Persoonlijk project.", "de": "Persönliches Projekt.", "fr": "Projet personnel.", "it": "Progetto personale.", "es": "Proyecto personal."}, "approach": {"en": "A robotic arm with NVIDIA's Video-to-Data, programmed by demonstration, for fast image capture, and neural networks that simulate print-and-capture degradation.", "pt": "Um braço robótico com NVIDIA's Video-to-Data, programado por demonstração, para captura rápida de imagens, e redes neuronais que simulam a degradação de impressão e captura.", "nl": "Een robotarm met NVIDIA's Video-to-Data, geprogrammeerd door demonstratie, voor snelle beeldopname, en neurale netwerken die degradatie door printen en vastleggen simuleren.", "de": "Ein Roboterarm mit NVIDIA's Video-to-Data, per Demonstration programmiert, für schnelle Bildaufnahme, und neuronale Netze, die Druck-und-Aufnahme-Degradation simulieren.", "fr": "Un bras robotique avec NVIDIA's Video-to-Data, programmé par démonstration, pour une capture d’images rapide, et des réseaux de neurones qui simulent la dégradation d’impression et de capture.", "it": "Un braccio robotico con NVIDIA's Video-to-Data, programmato per dimostrazione, per l’acquisizione rapida di immagini, e reti neurali che simulano il degrado di stampa e acquisizione.", "es": "Un brazo robótico con NVIDIA's Video-to-Data, programado por demostración, para la captura rápida de imágenes, y redes neuronales que simulan la degradación de impresión y captura."}, "obstacles": {"en": "Printing and photographing by hand was too slow and inconsistent to build datasets.", "pt": "Imprimir e fotografar à mão era demasiado lento e inconsistente para construir conjuntos de dados.", "nl": "Handmatig printen en fotograferen was te traag en te inconsistent om datasets op te bouwen.", "de": "Manuelles Drucken und Fotografieren war zu langsam und zu uneinheitlich, um Datensätze aufzubauen.", "fr": "Imprimer et photographier à la main était trop lent et irrégulier pour constituer des jeux de données.", "it": "Stampare e fotografare a mano era troppo lento e incoerente per costruire dataset.", "es": "Imprimir y fotografiar a mano era demasiado lento e irregular para construir conjuntos de datos."}, "persistence": {"en": "Automated the capture with a programmable robot arm, then learned the degradation so tests can run digitally.", "pt": "Automatizei a captura com um braço robótico programável e depois aprendi a degradação, para que os testes possam correr em digital.", "nl": "Automatiseerde de opname met een programmeerbare robotarm en leerde daarna de degradatie, zodat tests digitaal kunnen draaien.", "de": "Automatisierung der Aufnahme mit einem programmierbaren Roboterarm, dann Erlernen der Degradation, damit Tests digital laufen können.", "fr": "Automatisation de la capture avec un bras robotique programmable, puis apprentissage de la dégradation pour que les tests puissent tourner en numérique.", "it": "Ho automatizzato l’acquisizione con un braccio robotico programmabile, poi ho appreso il degrado, così i test possono girare in digitale.", "es": "Automaticé la captura con un brazo robótico programable y después aprendí la degradación, para que las pruebas puedan hacerse en digital."}, "outcome": {"en": "RoSS, a noise-simulation platform and benchmark; the goal is to show its results match real-world watermarking, face detection and face verification.", "pt": "RoSS, uma plataforma e benchmark de simulação de ruído; o objetivo é mostrar que os seus resultados correspondem ao mundo real em watermarking, deteção facial e verificação facial.", "nl": "RoSS, een platform en benchmark voor ruissimulatie; het doel is aan te tonen dat de resultaten overeenkomen met watermarking, gezichtsdetectie en gezichtsverificatie in de echte wereld.", "de": "RoSS, eine Plattform und ein Benchmark zur Rauschsimulation; Ziel ist zu zeigen, dass die Ergebnisse mit realem Watermarking, realer Gesichtsdetektion und Gesichtsverifikation übereinstimmen.", "fr": "RoSS, une plateforme et un benchmark de simulation de bruit ; l’objectif est de montrer que ses résultats correspondent au watermarking, à la détection et à la vérification faciales en conditions réelles.", "it": "RoSS, una piattaforma e un benchmark di simulazione del rumore; l’obiettivo è dimostrare che i suoi risultati corrispondono a watermarking, rilevamento e verifica del volto nel mondo reale.", "es": "RoSS, una plataforma y benchmark de simulación de ruido; el objetivo es demostrar que sus resultados coinciden con el watermarking, la detección facial y la verificación facial en el mundo real."}},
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

  // ---- Changes made in /panel/my-projects (KV "content:my-projects", worker/site_settings.js) ----
  // { hidden: [project ids], edits: { <id>: { title, short, story: { <part>: { <lang>: text } }, keywords: [..],
  //   links: [{label, url}] } } }: hidden projects are left out for visitors (dimmed in the panel); edits replace
  // the texts above. window.myProjects lets the panel (site-panel.js) apply them and edit a project in its popup.
  var LANGS = ['en', 'pt', 'nl', 'de', 'fr', 'it', 'es'];
  var BASE = JSON.parse(JSON.stringify(PROJECTS));
  var CONTENT = { hidden: [], edits: {} };
  var PANEL = !!window.SITE_PANEL_PREVIEW;
  var renderHooks = [];
  var currentFilter = 'all';
  function curLang() { var l = document.documentElement.getAttribute('lang'); return LANGS.indexOf(l) >= 0 ? l : 'en'; }
  function safeUrl(u) { return typeof u === 'string' && /^(https?:\/\/|\/|#|[a-z0-9][a-z0-9._~\/#?=&%-]*$)/i.test(u) && !/^[a-z]+:(?!\/\/)/i.test(u.replace(/^https?:/i, '')) ? u : null; }
  function merged() {
    return BASE.map(function (b) {
      var p = JSON.parse(JSON.stringify(b)), e = CONTENT.edits[b.id];
      if (!e) return p;
      if (typeof e.title === 'string') p.title = e.title;
      if (typeof e.short === 'string') p.shortDescription = e.short;
      if (e.story) STORY_PARTS.forEach(function (k) {
        if (!e.story[k]) return;
        p.story = p.story || {};
        p.story[k] = Object.assign({}, p.story[k] || {}, e.story[k]);
      });
      if (Array.isArray(e.keywords)) p.tech = e.keywords.slice();
      if (Array.isArray(e.links)) p.links = e.links.filter(function (l) { return safeUrl(l.url); });
      if (typeof e.pos === 'string' && /^\d{1,3}% \d{1,3}%$/.test(e.pos)) p.cardPos = e.pos;
      if (typeof e.heroPos === 'string' && /^\d{1,3}% \d{1,3}%$/.test(e.heroPos)) p.heroPos = e.heroPos;
      return p;
    });
  }
  function applyContent(content) {
    CONTENT = { hidden: (content && Array.isArray(content.hidden)) ? content.hidden : [], edits: (content && content.edits) || {} };
    PROJECTS = merged();
    if (document.getElementById('projects-grid') && modal) renderGrid();
  }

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
  // Some browsers hold back autoplay (Safari in Low Power Mode, a tab opened in the background): start a looping
  // video again once it has data, when the tab becomes visible, and on the visitor's first click, tap, key or scroll.
  var stalled = [];
  function kick(video) {
    if (!video.isConnected || !video.paused) return;
    var p = video.play();
    if (p && p.catch) p.catch(function () { if (stalled.indexOf(video) < 0) stalled.push(video); });
  }
  function kickStalled() {
    var list = stalled; stalled = [];
    list.forEach(function (v) {
      var r = v.getBoundingClientRect(); // only the ones on screen: the cards' observer starts the others
      if (v.isConnected && r.bottom > -120 && r.top < innerHeight + 120 && r.width) kick(v); else if (v.isConnected) stalled.push(v);
    });
  }
  ['pointerdown', 'keydown', 'touchstart', 'scroll'].forEach(function (t) { window.addEventListener(t, kickStalled, { passive: true }); });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) return;
    document.querySelectorAll('.pg-hero-media video').forEach(kick);
    kickStalled();
  });
  function autoPlay(video) {
    video.addEventListener('loadeddata', function () { kick(video); });
    video.addEventListener('canplay', function () { kick(video); });
    setTimeout(function () { kick(video); }, 0);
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
      if (project.cardPos) video.style.objectPosition = project.cardPos;
      art.appendChild(video);
    } else if (cardImageSrc) {
      var img = document.createElement('img');
      img.className = 'pg-still';
      img.src = cardImageSrc;
      img.alt = '';
      img.loading = 'lazy';
      if (project.cardPos) img.style.objectPosition = project.cardPos; // chosen with ✥ Move in the panel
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
    grid.innerHTML = '';
    PROJECTS.forEach(function (project) {
      var off = CONTENT.hidden.indexOf(project.id) >= 0;
      if (off && !PANEL) return; // hidden in the panel: not shown to visitors
      var card = buildCard(project);
      if (off) card.classList.add('pg-off-panel');
      grid.appendChild(card);
    });
    applyFilter(currentFilter);
    // Start each card video when it comes into view (some browsers hold back autoplay for videos off screen
    // or in low-power mode), and pause it again when it leaves, to save battery.
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          var v = en.target;
          if (en.isIntersecting) kick(v);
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
    renderHooks.forEach(function (f) { f(grid); });
  }

  var modal = null;
  var lastFocusedCard = null;

  // translated text on an element: data-en … data-es, shown in the page's language (site.js switches it later)
  function i18n(el, t) {
    if (typeof t === 'string') { el.textContent = t; return el; }
    LANGS.forEach(function (l) { if (t && t[l]) el.setAttribute('data-' + l, t[l]); });
    el.textContent = (t && (t[curLang()] || t.en)) || '';
    return el;
  }
  function subhead(id, label) {
    var h = document.getElementById(id);
    if (!h) {
      h = document.createElement('h3');
      h.id = id;
      h.className = 'project-modal-subhead';
      var target = document.getElementById(id.replace(/-h$/, ''));
      target.parentNode.insertBefore(h, target);
    }
    i18n(h, label);
    return h;
  }
  var editing = null; // { project, onSave, onCancel } while the panel edits a project in the popup

  function openModal(project, opts) {
    if (!modal) return;
    opts = opts || {};
    editing = opts.edit ? { project: project, onSave: opts.onSave, onCancel: opts.onCancel } : null;
    modal.classList.toggle('pm-editing', !!editing);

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

    var titleEl = document.getElementById('project-modal-title');
    var descriptionEl = document.getElementById('project-modal-description');
    descriptionEl.innerHTML = '';
    if (editing) {
      titleEl.setAttribute('data-field', 'title');
      var shortH = document.createElement('h3');
      shortH.className = 'pm-part-label';
      shortH.textContent = 'Card summary';
      var shortP = document.createElement('p');
      shortP.className = 'pm-part-text';
      shortP.setAttribute('data-field', 'short');
      shortP.textContent = project.shortDescription || '';
      var shortBox = document.createElement('section');
      shortBox.className = 'pm-part pm-part--short';
      shortBox.appendChild(shortH); shortBox.appendChild(shortP);
      descriptionEl.appendChild(shortBox);
    } else {
      titleEl.removeAttribute('data-field');
    }
    if (project.story) {
      // Problem, Complexity, Ownership, Approach, Obstacles, Persistence, Outcome
      STORY_PARTS.forEach(function (k) {
        var part = project.story[k];
        if (!part && !editing) return;
        var box = document.createElement('section');
        box.className = 'pm-part pm-part--' + k;
        // Visitors see plain paragraphs; the part name shows only while editing in the panel
        if (editing) {
          var h = i18n(document.createElement('h3'), STORY_LABELS.columns[k]);
          h.className = 'pm-part-label';
          box.appendChild(h);
        }
        var t = document.createElement('p');
        t.className = 'pm-part-text';
        if (editing) { t.setAttribute('data-field', 'story.' + k); t.textContent = (part && (part[curLang()] || part.en)) || ''; }
        else i18n(t, part);
        box.appendChild(t);
        descriptionEl.appendChild(box);
      });
    } else if (project.descriptionHtml) {
      descriptionEl.innerHTML += project.descriptionHtml;
    } else {
      descriptionEl.appendChild(document.createTextNode(project.description || project.shortDescription || ''));
    }

    var roleEl = document.getElementById('project-modal-role');
    roleEl.innerHTML = '';
    if (project.role && !project.story) {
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
    subhead('project-modal-tech-h', STORY_LABELS.keywords).hidden = !editing && !(project.tech || []).length;
    if (editing) {
      var kw = document.createElement('p');
      kw.className = 'pm-edit-lines';
      kw.setAttribute('data-field', 'keywords');
      kw.title = 'Keywords, separated by commas';
      kw.textContent = (project.tech || []).join(', ');
      techEl.appendChild(kw);
    } else (project.tech || []).forEach(function (t) {
      var chip = document.createElement('span');
      chip.className = 'project-tech-chip';
      chip.textContent = t;
      techEl.appendChild(chip);
    });

    var linksEl = document.getElementById('project-modal-links');
    linksEl.innerHTML = '';
    subhead('project-modal-links-h', STORY_LABELS.links).hidden = !editing && !(project.links || []).length;
    if (editing) {
      var ln = document.createElement('p');
      ln.className = 'pm-edit-lines';
      ln.setAttribute('data-field', 'links');
      ln.title = 'One link per line: Label | address';
      ln.textContent = (project.links || []).map(function (l) { return l.label + ' | ' + l.url; }).join('\n');
      linksEl.appendChild(ln);
    } else (project.links || []).forEach(function (l) {
      if (!safeUrl(l.url)) return;
      var a = document.createElement('a');
      a.className = 'download-btn download-btn--sm';
      a.href = l.url;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.textContent = l.label;
      linksEl.appendChild(a);
    });

    // panel edit mode: every field with data-field is typed into directly; Save / Cancel at the top
    var bar = modal.querySelector('.pm-editbar');
    if (bar) bar.remove();
    if (editing) {
      modal.querySelectorAll('[data-field]').forEach(function (el) { el.setAttribute('contenteditable', 'plaintext-only'); el.spellcheck = true; });
      bar = document.createElement('div');
      bar.className = 'pm-editbar';
      bar.innerHTML = '<span>Editing <b></b> · texts in <b></b></span><button type="button" class="pm-cancel">Cancel</button><button type="button" class="pm-save">Save</button>';
      bar.querySelectorAll('b')[0].textContent = project.title;
      bar.querySelectorAll('b')[1].textContent = curLang().toUpperCase();
      modal.querySelector('.project-modal-body').prepend(bar);
      bar.querySelector('.pm-save').addEventListener('click', function () {
        var v = { lang: curLang(), story: {} };
        modal.querySelectorAll('[data-field]').forEach(function (el) {
          var f = el.getAttribute('data-field'), t = el.textContent.replace(/\u00a0/g, ' ');
          if (f === 'title') v.title = t.trim();
          else if (f === 'short') v.short = t.trim();
          else if (f.indexOf('story.') === 0) v.story[f.slice(6)] = t.trim();
          else if (f === 'keywords') v.keywords = t.split(/[,\n]/).map(function (x) { return x.trim(); }).filter(Boolean);
          else if (f === 'links') v.links = t.split('\n').map(function (line) {
            var i = line.lastIndexOf('|');
            return i < 0 ? null : { label: line.slice(0, i).trim(), url: line.slice(i + 1).trim() };
          }).filter(function (l) { return l && l.label && safeUrl(l.url); });
        });
        if (editing && editing.onSave) editing.onSave(v);
      });
      bar.querySelector('.pm-cancel').addEventListener('click', closeModal);
    } else {
      modal.querySelectorAll('[contenteditable]').forEach(function (el) { el.removeAttribute('contenteditable'); });
    }

    lastFocusedCard = document.activeElement;
    modal.classList.add('is-open');
    modal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    document.documentElement.classList.add('pm-lock');   // the page scrolls on <html>: lock it too (style.css)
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
    if (project && (PANEL || CONTENT.hidden.indexOf(project.id) < 0)) openModal(project);
  }

  function closeModal() {
    if (!modal) return;
    if (editing) { var cancel = editing.onCancel; editing = null; modal.classList.remove('pm-editing'); if (cancel) cancel(); }
    modal.classList.remove('is-open');
    modal.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    document.documentElement.classList.remove('pm-lock');
    // Opened from a link like my-projects.html#codeface: drop the hash so the same link works again.
    if (location.hash && findProject(location.hash.slice(1))) {
      history.replaceState(null, '', location.pathname + location.search);
    }
    if (lastFocusedCard && typeof lastFocusedCard.focus === 'function') {
      lastFocusedCard.focus();
    }
  }

  function applyFilter(filter) {
    currentFilter = filter;
    document.querySelectorAll('#projects-grid .pg-card').forEach(function (card) {
      var matches = filter === 'all' || card.getAttribute('data-category') === filter;
      card.hidden = !matches;
    });
  }

  // Hero picture: the Cinema, Cinema 2 and Studio Masonry styles show one random project's card picture (image,
  // GIF or looping video) in the hero instead of a portrait; a click opens that project. Switched on and off in
  // /panel/my-projects (KV heromedia:my-projects, {show, skip}; skip = projects left out of the random pick); in the
  // panel a hidden picture stays, faded.
  var HERO_LAYOUTS = ['cinema', 'cinema2', 'masonry'];
  var heroShow = true, heroSkip = [], heroPick = null;
  // phones (≤640px) never show the top picture, in any style (Cinema 2 Curve = cinema2 here)
  var HERO_PHONE = window.matchMedia ? window.matchMedia('(max-width: 640px)') : { matches: false };
  function heroLayout() { return !HERO_PHONE.matches && HERO_LAYOUTS.indexOf(document.documentElement.getAttribute('data-projects-layout')) >= 0; }
  function heroCandidates() {
    return PROJECTS.filter(function (p) {
      return (p.cardVideo || p.video || p.cardImage || p.image) && (PANEL || CONTENT.hidden.indexOf(p.id) < 0) && heroSkip.indexOf(p.id) < 0;
    });
  }
  function renderHero(reshuffle) {
    var intro = document.querySelector('.pg-intro');
    if (!intro) return;
    var fig = intro.querySelector('.pg-hero-media');
    var list = heroCandidates();
    var on = heroLayout() && list.length && (heroShow || PANEL);
    intro.classList.toggle('pg-hm-none', !on);
    if (!on) { if (fig) fig.remove(); return; }
    var ids = list.map(function (p) { return p.id; });
    if (reshuffle || !heroPick || ids.indexOf(heroPick) < 0) {
      var others = ids.filter(function (id) { return id !== heroPick; });
      heroPick = (others.length ? others : ids)[Math.floor(Math.random() * (others.length || ids.length))];
    }
    var project = findProject(heroPick);
    if (!fig || fig.getAttribute('data-project-id') !== heroPick) {
      if (fig) fig.remove();
      fig = document.createElement('figure');
      fig.className = 'pg-hero-media';
      fig.setAttribute('data-project-id', heroPick);
      fig.tabIndex = 0;
      fig.setAttribute('role', 'button');
      var vsrc = project.cardVideo || project.video, isrc = project.cardImage || project.image;
      if (vsrc) { var v = loopVideo(vsrc, project.cardPoster || project.poster); v.setAttribute('aria-hidden', 'true'); fig.appendChild(v); autoPlay(v); }
      else { var im = document.createElement('img'); im.src = isrc; im.alt = ''; fig.appendChild(im); }
      var cap = document.createElement('figcaption');
      fig.appendChild(cap);
      fig.addEventListener('click', function () { var p = findProject(fig.getAttribute('data-project-id')); if (p) openModal(p); });
      fig.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fig.click(); } });
      intro.insertBefore(fig, intro.firstChild);
    }
    var heroPic = fig.querySelector('video, img');
    if (heroPic) heroPic.style.objectPosition = project.heroPos || project.cardPos || ''; // ✥ Move in the panel
    fig.querySelector('figcaption').textContent = project.title;
    fig.setAttribute('aria-label', 'Open project: ' + project.title);
    fig.classList.toggle('pg-hm-off', !heroShow);
  }

  document.addEventListener('DOMContentLoaded', function () {
    modal = document.getElementById('project-modal');
    if (!modal) return;

    window.myProjects = {
      apply: applyContent,
      content: function () { return CONTENT; },
      base: function (id) { return BASE.filter(function (b) { return b.id === id; })[0] || null; },
      project: findProject,
      edit: function (id, onSave, onCancel) { var p = findProject(id); if (p) openModal(p, { edit: true, onSave: onSave, onCancel: onCancel }); },
      close: closeModal,
      onRender: function (f) { renderHooks.push(f); var g = document.getElementById('projects-grid'); if (g) f(g); },
      safeUrl: safeUrl,
      parts: STORY_PARTS,
      hero: function (show, reshuffle, skip) { if (typeof show === 'boolean') heroShow = show; if (Array.isArray(skip)) heroSkip = skip.slice(); renderHero(reshuffle); },
    };
    // first paint: the changes cached from the last visit; the live ones follow from /api/settings/my-projects
    var cached = null;
    if (!PANEL) { try { cached = JSON.parse(localStorage.getItem('projects-content-live') || 'null'); } catch (e) {} }
    if (cached) { CONTENT = { hidden: cached.hidden || [], edits: cached.edits || {} }; PROJECTS = merged(); }
    try { var hc = JSON.parse(localStorage.getItem('projects-hero-live') || 'null'); if (hc && typeof hc.show === 'boolean') { heroShow = hc.show; heroSkip = Array.isArray(hc.skip) ? hc.skip : []; } } catch (e) {}
    renderGrid();
    renderHero();
    renderHooks.push(function () { renderHero(); });
    new MutationObserver(function () { renderHero(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-projects-layout'] });
    if (HERO_PHONE.addEventListener) HERO_PHONE.addEventListener('change', function () { renderHero(); });
    if (window.SiteLook && window.SiteLook.ready) window.SiteLook.ready.then(function (d) {
      if (d && d.heroMedia) {
        if (!PANEL) { try { localStorage.setItem('projects-hero-live', JSON.stringify(d.heroMedia)); } catch (e) {} }
        heroShow = d.heroMedia.show; heroSkip = Array.isArray(d.heroMedia.skip) ? d.heroMedia.skip : []; renderHero();
      }
      if (!d || !d.content) return;
      if (!PANEL) { try { localStorage.setItem('projects-content-live', JSON.stringify(d.content)); } catch (e) {} }
      applyContent(d.content);
    });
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
