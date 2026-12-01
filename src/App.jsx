import { useState, useRef, useEffect } from 'react';
import { Capacitor } from '@capacitor/core';
import './App.css';

export default function App() {
  const [pantalla, setPantalla] = useState('inicio');
  const [aves, setAves] = useState([]);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState('');

  // Estados del reproductor de sonido y su barra de progreso
  const [reproduciendoId, setReproduciendoId] = useState(null);
  const [pausado, setPausado] = useState(false);
  const [tiempoActual, setTiempoActual] = useState(0);
  const [duracion, setDuracion] = useState(0);

  const audioRef = useRef(null);

  const detenerAudio = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.src = '';
      audioRef.current = null;
    }
    setReproduciendoId(null);
    setPausado(false);
    setTiempoActual(0);
    setDuracion(0);
  };

  useEffect(() => {
    return () => {
      detenerAudio();
    };
  }, []);

  const normalizarUrl = (url) => {
    if (!url || typeof url !== 'string') return '';
    return url.startsWith('//') ? `https:${url}` : url;
  };

  const obtenerUrlSonograma = (ave) => {
    const cruda = ave?.sono?.med || ave?.sono?.small || ave?.sono?.large || '';
    return normalizarUrl(cruda);
  };

  const cargarAves = async () => {
    setPantalla('lista');
    setCargando(true);
    setError('');
    setAves([]);

    try {
      const apiKey = (import.meta.env.VITE_XENO_CANTO_KEY || '').trim();
      if (!apiKey) {
        throw new Error('No se encontró VITE_XENO_CANTO_KEY en el archivo .env');
      }

      const baseUrl = Capacitor.isNativePlatform()
        ? 'https://xeno-canto.org/api/3/recordings'
        : '/api/xeno/recordings';

      const url = `${baseUrl}?query=cnt:guatemala&key=${encodeURIComponent(apiKey)}`;
      const respuesta = await fetch(url);

      if (!respuesta.ok) {
        throw new Error(`Error HTTP ${respuesta.status}: revisa tu conexión o API Key`);
      }

      const datos = await respuesta.json();

      if (datos?.error) {
        throw new Error(datos.message || 'Xeno-canto devolvió un error en la consulta');
      }

      const listaValidada = Array.isArray(datos?.recordings) ? datos.recordings : [];
      if (listaValidada.length === 0) {
        throw new Error('No se encontraron grabaciones para Guatemala.');
      }

      setAves(listaValidada);
    } catch (err) {
      setError(err.message || 'Error al conectar con el servicio de Xeno-canto');
    } finally {
      setCargando(false);
    }
  };

  const alternarAudio = (ave) => {
    if (!ave?.file) {
      setError('Este registro no tiene archivo de audio disponible.');
      return;
    }

    if (reproduciendoId === ave.id && audioRef.current) {
      if (audioRef.current.paused) {
        audioRef.current.play();
        setPausado(false);
      } else {
        audioRef.current.pause();
        setPausado(true);
      }
      return;
    }

    detenerAudio();

    const urlAudio = normalizarUrl(ave.file);
    const nuevoAudio = new Audio(urlAudio);
    audioRef.current = nuevoAudio;

    setReproduciendoId(ave.id);
    setPausado(false);

    nuevoAudio.onloadedmetadata = () => {
      setDuracion(Number.isFinite(nuevoAudio.duration) ? nuevoAudio.duration : 0);
    };

    nuevoAudio.ontimeupdate = () => {
      setTiempoActual(nuevoAudio.currentTime || 0);
    };

    nuevoAudio.onended = () => {
      detenerAudio();
    };

    nuevoAudio.onerror = () => {
      detenerAudio();
      setError('No se pudo cargar el audio de esta ave.');
    };

    nuevoAudio.play().catch(() => {
      detenerAudio();
      setError('No se pudo iniciar la reproducción del sonido.');
    });
  };

  const moverProgresoAudio = (e) => {
    const nuevoTiempo = parseFloat(e.target.value);
    if (audioRef.current) {
      audioRef.current.currentTime = nuevoTiempo;
      setTiempoActual(nuevoTiempo);
    }
  };

  const formatearTiempo = (segundos) => {
    if (!segundos || !Number.isFinite(segundos)) return '0:00';
    const min = Math.floor(segundos / 60);
    const seg = Math.floor(segundos % 60);
    return `${min}:${seg < 10 ? '0' : ''}${seg}`;
  };

  const volverInicio = () => {
    detenerAudio();
    setError('');
    setPantalla('inicio');
  };

  return (
    <div className="contenedor-movil">
      {pantalla === 'inicio' ? (
        <main className="pantalla-inicio">
          <h1 className="titulo-inicio">Inicio</h1>

          <div className="datos-estudiante">
            <p className="nombre-estudiante">OSCAR ANDRÉ CASTAÑEDA GARCIA</p>
            <p className="carnet-estudiante">07144106</p>
          </div>

          <button className="btn-cargar" onClick={cargarAves}>
            Cargar
          </button>
        </main>
      ) : (
        <main className="pantalla-lista">
          <header className="encabezado-lista">
            <button className="btn-volver" onClick={volverInicio} aria-label="Volver">
              ←
            </button>
            <h2>Aves de Guatemala</h2>
          </header>

          {cargando && (
            <div className="contenedor-progreso-api">
              <div className="barra-progreso-api">
                <div className="barra-progreso-relleno" />
              </div>
              <p className="texto-cargando">Consultando aves de Guatemala...</p>
            </div>
          )}

          {error && <p className="estado-error">{error}</p>}

          <div className="lista-aves">
            {aves.map((ave) => {
              const esSeleccionada = reproduciendoId === ave.id;
              const estaSonando = esSeleccionada && !pausado;
              const urlSonograma = obtenerUrlSonograma(ave);

              return (
                <article key={ave.id} className="tarjeta-ave">
                  {/* Contenedor de sonograma + botón de Play/Pausa */}
                  <div className={`contenedor-sonograma ${estaSonando ? 'reproduciendo' : ''}`}>
                    {urlSonograma ? (
                      <img
                        src={urlSonograma}
                        alt={`Sonograma de ${ave.en || ave.gen || 'ave'}`}
                        className="img-sonograma"
                        loading="lazy"
                      />
                    ) : (
                      <div className="sonograma-vacio">Sonograma no disponible</div>
                    )}

                    <button
                      type="button"
                      className={`btn-sonido ${estaSonando ? 'activo' : ''}`}
                      onClick={() => alternarAudio(ave)}
                      title="Reproducir o pausar sonido"
                    >
                      {estaSonando ? '⏸' : '▶'}
                    </button>
                  </div>

                  <span className="etiqueta-sonido">
                    {estaSonando
                      ? 'Reproduciendo sonido...'
                      : esSeleccionada
                        ? 'En pausa'
                        : 'Reproducir Sonido'}
                  </span>

                  {esSeleccionada && (
                    <div className="reproductor-progreso">
                      <span className="tiempo-audio">{formatearTiempo(tiempoActual)}</span>
                      <input
                        type="range"
                        min="0"
                        max={duracion || 100}
                        step="0.1"
                        value={tiempoActual}
                        onChange={moverProgresoAudio}
                        className="slider-audio"
                      />
                      <span className="tiempo-audio">{formatearTiempo(duracion)}</span>
                    </div>
                  )}

                  <p className="dato-ave">
                    <strong>Familia:</strong> {ave.fam || ave.gen || 'No especificada'}
                  </p>
                  <p className="dato-ave">
                    <strong>Nombre:</strong> {ave.en || `${ave.gen} ${ave.sp}`}
                  </p>
                  <p className="dato-ave">
                    <strong>Ubicación:</strong> {ave.loc || 'Guatemala'}
                  </p>
                  <p className="dato-ave">
                    <strong>Descubridor:</strong> {ave.rec || 'Anónimo'}
                  </p>
                </article>
              );
            })}
          </div>
        </main>
      )}
    </div>
  );
}