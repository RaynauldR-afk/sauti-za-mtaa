import { useEffect, useMemo, useRef, useState } from "react";
import {
  Search, Home, Compass, Library, Heart, Play, Pause, SkipBack, SkipForward,
  Volume2, Menu, Music2, UploadCloud, X, ChevronDown, Radio, ListMusic
} from "lucide-react";

const communities = ["All", "Kalenjin", "Luo", "Kikuyu", "Kamba", "Luhya", "Mijikenda", "Somali", "Maasai"];
const API = import.meta.env.VITE_API_URL || "";

function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

function App() {
  const [songs, setSongs] = useState([]);
  const [query, setQuery] = useState("");
  const [community, setCommunity] = useState("All");
  const [current, setCurrent] = useState(null);
  const [playing, setPlaying] = useState(false);
  const [liked, setLiked] = useState([]);
  const [activeTab, setActiveTab] = useState("Home");
  const [showAdmin, setShowAdmin] = useState(false);
  const [installPrompt, setInstallPrompt] = useState(null);
  const [error, setError] = useState("");
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.8);
  const [muted, setMuted] = useState(false);
  const audioRef = useRef(null);

  async function loadSongs() {
    try {
      const params = new URLSearchParams();
      if (query.trim()) params.set("q", query.trim());
      if (community !== "All") params.set("community", community);
      const response = await fetch(`${API}/api/songs?${params.toString()}`);
      if (!response.ok) throw new Error("Could not load the catalogue.");
      const data = await response.json();
      setSongs(data);
      setError("");
    } catch {
      setSongs([]);
      setError("Connect Supabase and upload your first songs to populate the catalogue.");
    }
  }

  useEffect(() => { loadSongs(); }, [query, community]);

  useEffect(() => {
    const handler = (event) => { event.preventDefault(); setInstallPrompt(event); };
    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  // Load the selected track into the browser's audio element.
  useEffect(() => {
    const audio = audioRef.current;
    if (!current || !audio) return;

    audio.src = current.audio_url;
    audio.load();
    setCurrentTime(0);
    setDuration(0);

    if (playing) {
      audio.play().catch(() => setPlaying(false));
    }
  }, [current]);

  // Keep the actual audio element in sync with the play/pause button.
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !current) return;

    if (playing) {
      audio.play().catch(() => setPlaying(false));
    } else {
      audio.pause();
    }
  }, [playing, current]);

  // Apply volume and mute settings to the real audio element.
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = volume;
    audio.muted = muted;
  }, [volume, muted]);

  const visibleSongs = songs;
  const isLiked = (id) => liked.includes(id);

  function playSong(song) {
    if (current?.id === song.id) {
      setPlaying(true);
      return;
    }
    setCurrent(song);
    setPlaying(true);
  }

  function changeTrack(direction) {
    if (!songs.length) return;

    const index = songs.findIndex((song) => song.id === current?.id);
    let nextIndex;

    if (index === -1) {
      nextIndex = direction > 0 ? 0 : songs.length - 1;
    } else {
      nextIndex = (index + direction + songs.length) % songs.length;
    }

    const next = songs[nextIndex];

    // With a one-song catalogue, Next/Previous restarts that same song.
    if (next.id === current?.id) {
      const audio = audioRef.current;
      if (audio) {
        audio.currentTime = 0;
        audio.play().catch(() => setPlaying(false));
      }
      setCurrentTime(0);
      setPlaying(true);
      return;
    }

    setCurrent(next);
    setPlaying(true);
  }

  function nextSong() {
    changeTrack(1);
  }

  function previousSong() {
    changeTrack(-1);
  }

  function handleSeek(event) {
    const value = Number(event.target.value);
    if (!Number.isFinite(value) || !audioRef.current) return;
    audioRef.current.currentTime = value;
    setCurrentTime(value);
  }

  function handleVolumeChange(event) {
    const value = Number(event.target.value);
    setVolume(value);
    setMuted(value === 0);
  }

  function toggleMute() {
    if (muted || volume === 0) {
      setMuted(false);
      if (volume === 0) setVolume(0.8);
    } else {
      setMuted(true);
    }
  }

  function toggleLike(song) {
    setLiked((old) => old.includes(song.id) ? old.filter((id) => id !== song.id) : [...old, song.id]);
  }

  return <div className="app-shell">
    <aside className="sidebar">
      <div className="brand"><div className="brand-mark"><Music2 size={23}/></div><span>SAUTI <b>ZA MTAA</b></span></div>
      <div className="side-label">MENU</div>
      <button className={`nav-link ${activeTab === "Home" ? "active" : ""}`} onClick={() => setActiveTab("Home")}><Home/> Home</button>
      <button className={`nav-link ${activeTab === "Discover" ? "active" : ""}`} onClick={() => setActiveTab("Discover")}><Compass/> Discover</button>
      <button className={`nav-link ${activeTab === "Your Library" ? "active" : ""}`} onClick={() => setActiveTab("Your Library")}><Library/> Your Library</button>
      <div className="side-label community-label">COMMUNITIES</div>
      {communities.slice(1).map((c) => <button key={c} className={`community-link ${community === c ? "selected" : ""}`} onClick={() => {setCommunity(c); setActiveTab("Discover");}}>{c}</button>)}
      <div className="sidebar-bottom"><div className="community-note"><span className="note-icon">♫</span><b>Our music. Our stories.</b><small>Celebrating the sounds of Kenya.</small></div>
      <button className="admin-link" onClick={() => setShowAdmin(true)}><UploadCloud size={16}/> Artist / Admin upload</button></div>
    </aside>

    <main className="main-content">
      <header className="topbar">
        <div className="mobile-brand"><Music2 size={21}/> SAUTI ZA MTAA</div>
        <div className="search-box"><Search size={18}/><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search songs, artists, communities..."/><kbd>⌕</kbd></div>
        <button className="install-btn" onClick={async () => installPrompt ? (await installPrompt.prompt(), setInstallPrompt(null)) : alert("On Android Chrome, open the browser menu and choose 'Install app' or 'Add to Home screen'.")}>Install app</button>
      </header>

      <section className="welcome">
        <div className="welcome-copy"><span className="eyebrow">THE SOUND OF OUR PEOPLE</span><h1>Every community<br/>has a <em>sound.</em></h1><p>Discover the music, voices and rhythms that bring Kenya together.</p>
        <button className="primary-btn" onClick={() => document.getElementById("song-list")?.scrollIntoView({behavior:"smooth"})}><Play size={17} fill="currentColor"/> Explore music</button></div>
        <div className="welcome-art"><div className="art-circle circle-one"></div><div className="art-circle circle-two"></div><div className="art-disc"><div className="disc-center"><Music2 size={39}/></div></div><span className="floating-word word-one">SAUTI</span><span className="floating-word word-two">KENYA</span></div>
      </section>

      <section className="community-section">
        <div className="section-heading"><div><span className="eyebrow">ROOTED IN CULTURE</span><h2>Explore communities</h2></div><button className="text-button" onClick={() => {setCommunity("All");setActiveTab("Discover");}}>View all <ChevronDown size={15}/></button></div>
        <div className="community-pills">{communities.map((c) => <button key={c} onClick={() => setCommunity(c)} className={community === c ? "pill active-pill" : "pill"}>{c === "All" ? "All communities" : c}</button>)}</div>
      </section>

      <section className="songs-section" id="song-list">
        <div className="section-heading"><div><span className="eyebrow">FRESH FROM THE COMMUNITY</span><h2>{community === "All" ? "Music for your ears" : `${community} sounds`}</h2></div><span className="song-count">{visibleSongs.length} {visibleSongs.length === 1 ? "song" : "songs"}</span></div>
        {error && <div className="empty-state"><div className="empty-icon"><Radio size={27}/></div><h3>Your community playlist is waiting</h3><p>{error}</p><button className="outline-btn" onClick={() => setShowAdmin(true)}><UploadCloud size={16}/> Upload your first song</button></div>}
        {!error && visibleSongs.length === 0 && <div className="empty-state"><Music2 size={28}/><h3>No songs found</h3><p>Try another community or search term.</p></div>}
        {visibleSongs.length > 0 && <div className="song-list">
          {visibleSongs.map((song) => <div className={`song-row ${current?.id === song.id ? "current-song" : ""}`} key={song.id}>
            <button className="row-play" onClick={() => current?.id === song.id && playing ? setPlaying(false) : playSong(song)}>{current?.id === song.id && playing ? <Pause size={17}/> : <Play size={17} fill="currentColor"/>}</button>
            <div className="cover-thumb"><Music2 size={20}/></div>
            <div className="song-info"><b>{song.title}</b><span>{song.artist}</span></div>
            <span className="song-community">{song.community}</span><span className="song-genre">{song.genre || song.language || "Kenyan music"}</span>
            <button className={`like-btn ${isLiked(song.id) ? "liked" : ""}`} onClick={() => toggleLike(song)} aria-label="Like song"><Heart size={18} fill={isLiked(song.id) ? "currentColor" : "none"}/></button>
          </div>)}
        </div>}
      </section>
      <footer>Made with <span>♥</span> for Kenyan music and culture.</footer>
    </main>

    <nav className="mobile-nav">
      <button onClick={() => {setActiveTab("Home");setCommunity("All");}} className={activeTab === "Home" ? "chosen" : ""}><Home/><span>Home</span></button>
      <button onClick={() => setActiveTab("Discover")} className={activeTab === "Discover" ? "chosen" : ""}><Compass/><span>Discover</span></button>
      <button onClick={() => setActiveTab("Your Library")} className={activeTab === "Your Library" ? "chosen" : ""}><Library/><span>Library</span></button>
      <button onClick={() => setShowAdmin(true)}><UploadCloud/><span>Upload</span></button>
    </nav>

    <div className="player-bar">
      <div className="player-track">
        {current ? <>
          <div className="mini-cover"><Music2 size={18}/></div>
          <div className="player-meta"><b>{current.title}</b><span>{current.artist}</span></div>
          <button className="like-btn" onClick={() => toggleLike(current)} aria-label="Like song"><Heart size={17} fill={isLiked(current.id) ? "currentColor" : "none"}/></button>
        </> : <div className="player-placeholder"><Music2 size={20}/><span>Select a song to start listening</span></div>}
      </div>

      <div className="player-controls">
        <div className="control-buttons">
          <button onClick={previousSong} aria-label="Previous track" title="Previous track" disabled={!songs.length}><SkipBack/></button>
          <button className="big-play" onClick={() => current && setPlaying((value) => !value)} aria-label="Play or pause" disabled={!current}>
            {playing ? <Pause fill="currentColor"/> : <Play fill="currentColor"/>}
          </button>
          <button onClick={nextSong} aria-label="Next track" title="Next track" disabled={!songs.length}><SkipForward/></button>
        </div>
        <div className="progress-line">
          <span>{formatTime(currentTime)}</span>
          <input
            className="progress-track"
            type="range"
            min="0"
            max={duration || 0}
            step="0.1"
            value={Math.min(currentTime, duration || 0)}
            onChange={handleSeek}
            disabled={!current || !duration}
            aria-label="Seek through song"
            style={{ accentColor: "#1ed760", cursor: current && duration ? "pointer" : "default" }}
          />
          <span>{duration ? formatTime(duration) : "0:00"}</span>
        </div>
      </div>

      <div className="player-volume">
        <button onClick={toggleMute} aria-label={muted ? "Unmute" : "Mute"} title={muted ? "Unmute" : "Mute"} disabled={!current}>
          <Volume2 size={18}/>
        </button>
        <input
          type="range"
          min="0"
          max="1"
          step="0.01"
          value={muted ? 0 : volume}
          onChange={handleVolumeChange}
          aria-label="Volume"
          title={`Volume: ${Math.round((muted ? 0 : volume) * 100)}%`}
          style={{ width: "90px", accentColor: "#1ed760", cursor: "pointer" }}
        />
        <span>{muted ? "Muted" : `${Math.round(volume * 100)}%`}</span>
      </div>
    </div>

    <audio
      ref={audioRef}
      preload="metadata"
      onLoadedMetadata={(event) => setDuration(Number.isFinite(event.currentTarget.duration) ? event.currentTarget.duration : 0)}
      onDurationChange={(event) => setDuration(Number.isFinite(event.currentTarget.duration) ? event.currentTarget.duration : 0)}
      onTimeUpdate={(event) => setCurrentTime(event.currentTarget.currentTime)}
      onEnded={nextSong}
      onPlay={() => setPlaying(true)}
      onPause={() => setPlaying(false)}
      onError={() => { setPlaying(false); setError("This song could not be played. Check its cloud storage URL."); }}
    />

    {showAdmin && <AdminModal onClose={() => setShowAdmin(false)} onUploaded={() => {setShowAdmin(false);loadSongs();}}/>}
  </div>;
}

function AdminModal({ onClose, onUploaded }) {
  const [form, setForm] = useState({title:"",artist:"",community:"Kalenjin",language:"",county:"",genre:""});
  const [file, setFile] = useState(null);
  const [token, setToken] = useState("");
  const [rights, setRights] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  function change(key, value) { setForm((old) => ({...old, [key]:value})); }
  async function submit(event) {
    event.preventDefault(); setBusy(true); setMessage("");
    try {
      const data = new FormData();
      Object.entries(form).forEach(([key,value]) => data.append(key,value));
      data.append("rights_confirmed", String(rights)); data.append("audio", file);
      const response = await fetch(`${import.meta.env.VITE_API_URL || ""}/api/admin/songs`, {method:"POST",headers:{"x-admin-token":token},body:data});
      const result = await response.json();
      if (!response.ok) throw new Error(result.detail || "Upload failed.");
      onUploaded();
    } catch (err) { setMessage(err.message); }
    finally { setBusy(false); }
  }
  return <div className="modal-backdrop" onClick={onClose}><div className="admin-modal" onClick={(e)=>e.stopPropagation()}>
    <div className="modal-head"><div><span className="eyebrow">GROW THE CATALOGUE</span><h2>Upload a song</h2></div><button onClick={onClose}><X/></button></div>
    <form onSubmit={submit}>
      <label>Song title<input required value={form.title} onChange={(e)=>change("title",e.target.value)} placeholder="Song title"/></label>
      <label>Artist name<input required value={form.artist} onChange={(e)=>change("artist",e.target.value)} placeholder="Artist or group"/></label>
      <div className="form-grid"><label>Community<select value={form.community} onChange={(e)=>change("community",e.target.value)}>{communities.slice(1).map(c=><option key={c}>{c}</option>)}</select></label><label>Language<input value={form.language} onChange={(e)=>change("language",e.target.value)} placeholder="e.g. Kipsigis"/></label></div>
      <div className="form-grid"><label>County<input value={form.county} onChange={(e)=>change("county",e.target.value)} placeholder="e.g. Nakuru"/></label><label>Genre<input value={form.genre} onChange={(e)=>change("genre",e.target.value)} placeholder="Traditional, Gospel..."/></label></div>
      <label>MP3 audio file<input required type="file" accept=".mp3,audio/mpeg" onChange={(e)=>setFile(e.target.files[0])}/></label>
      <label>Admin upload token<input required type="password" value={token} onChange={(e)=>setToken(e.target.value)} placeholder="Set in your backend environment"/></label>
      <label className="check-label"><input type="checkbox" checked={rights} onChange={(e)=>setRights(e.target.checked)}/> I own this recording or have permission to stream it.</label>
      {message && <div className="form-error">{message}</div>}
      <button className="primary-btn submit-btn" disabled={busy || !file || !rights}>{busy ? "Uploading..." : "Upload to Sauti za Mtaa"}</button>
    </form>
  </div></div>;
}

export default App;
