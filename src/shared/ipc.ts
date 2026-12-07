/**
 * The single source of truth for renderer <-> main communication.
 *
 * - `BigBuncherApi` describes every callable method, grouped by namespace.
 * - `API_METHODS` lists the same methods at runtime; the preload script turns each
 *   entry into `ipcRenderer.invoke('<namespace>:<method>')` and the main process
 *   registers a handler for it (see src/main/ipc.ts).
 * - `AppEvents` describes push events sent from main to the renderer.
 *
 * Adding a feature = add the method here, implement it in a main-process service,
 * then call it from the UI through `window.bigbuncher`.
 */
import type {
  Account,
  BisectState,
  DevLogLine,
  DevProfile,
  DevProjectInfo,
  Diagnosis,
  DownloadedFile,
  FixAction,
  FixResult,
  GraphicsInfo,
  ModJarInfo,
  GameLogLine,
  GameState,
  Instance,
  InstalledMod,
  LauncherInfo,
  LoaderId,
  LoaderVersion,
  McVersion,
  MultiPack,
  NewStateRequest,
  ResourcePack,
  UpdateInfo,
  ModProviderId,
  ModProviderInfo,
  ModSearchQuery,
  ModSearchResult,
  NewInstanceRequest,
  NewsItem,
  Playtime,
  AddonFile,
  EmbedRect,
  EmbedState,
  EmbeddableWindow,
  AddonTemplate,
  AvailableAddon,
  Settings,
  ServerStatus,
  SharePreview,
  ShareResult,
  SkinEntry,
  SkinModel,
  TaskState
} from './types'

export interface BigBuncherApi {
  window: {
    minimize(): Promise<void>
    toggleMaximize(): Promise<void>
    close(): Promise<void>
  }
  system: {
    openPath(path: string): Promise<void>
    openExternal(url: string): Promise<void>
    pickDirectory(title: string): Promise<string | null>
    pickFile(title: string, extensions: string[]): Promise<string | null>
    totalMemoryMb(): Promise<number>
    appVersion(): Promise<string>
  }
  settings: {
    get(): Promise<Settings>
    update(patch: Partial<Settings>): Promise<Settings>
    detectJava(): Promise<{ path: string; version: string }[]>
  }
  accounts: {
    list(): Promise<Account[]>
    addOffline(name: string): Promise<Account>
    loginMicrosoft(): Promise<Account>
    remove(uuid: string): Promise<void>
    select(uuid: string): Promise<void>
  }
  versions: {
    listMinecraft(includeSnapshots: boolean): Promise<McVersion[]>
    listLoaderVersions(loader: LoaderId, mcVersion: string): Promise<LoaderVersion[]>
    listLoaderGameVersions(loader: LoaderId): Promise<string[]>
  }
  instances: {
    list(): Promise<Instance[]>
    create(request: NewInstanceRequest): Promise<Instance>
    rename(id: string, name: string): Promise<Instance>
    remove(id: string): Promise<void>
    repair(id: string): Promise<void>
    openFolder(id: string): Promise<void>
    select(id: string): Promise<void>
  }
  game: {
    /** 'blocked' = the pre-launch check found problems and sent a `diagnosis` event instead. */
    launch(instanceId: string, opts?: { skipPreflight?: boolean; server?: string }): Promise<'started' | 'blocked'>
    /** Stops one game, or all running games when no instance is given. */
    stop(instanceId?: string): Promise<void>
    state(): Promise<GameState>
  }
  mods: {
    providers(): Promise<ModProviderInfo[]>
    search(query: ModSearchQuery): Promise<ModSearchResult>
    install(instanceId: string, provider: ModProviderId, projectId: string): Promise<InstalledMod[]>
    listInstalled(instanceId: string): Promise<InstalledMod[]>
    setEnabled(instanceId: string, fileName: string, enabled: boolean): Promise<InstalledMod[]>
    remove(instanceId: string, fileName: string): Promise<InstalledMod[]>
    addFromFile(instanceId: string): Promise<InstalledMod[]>
    /** A jar the browser downloaded (DownloadedFile.path) → into the instance, remembering the site. */
    installDownloaded(instanceId: string, path: string, site?: string, url?: string): Promise<InstalledMod[]>
    openFolder(instanceId: string): Promise<void>
  }
  skins: {
    list(): Promise<SkinEntry[]>
    importFile(): Promise<SkinEntry | null>
    importByUsername(username: string): Promise<SkinEntry>
    save(entry: { id?: string; name: string; model: SkinModel; dataUrl: string }): Promise<SkinEntry>
    remove(id: string): Promise<void>
    applyToAccount(uuid: string, skinId: string): Promise<{ uploadedToMojang: boolean }>
    exportFile(id: string): Promise<boolean>
    /** Default Steve skin as a data URL (used for previews and as the editor base). */
    defaultSkin(): Promise<string>
  }
  resourcepacks: {
    listShared(): Promise<ResourcePack[]>
    addShared(): Promise<ResourcePack[]>
    removeShared(fileName: string): Promise<ResourcePack[]>
    setAutoEnable(fileName: string, enabled: boolean): Promise<ResourcePack[]>
    listForInstance(instanceId: string): Promise<ResourcePack[]>
    addToInstance(instanceId: string): Promise<ResourcePack[]>
    removeFromInstance(instanceId: string, fileName: string): Promise<ResourcePack[]>
    openSharedFolder(): Promise<void>
    openInstanceFolder(instanceId: string): Promise<void>
  }
  multipacks: {
    list(): Promise<MultiPack[]>
    create(fromInstanceId: string, name: string): Promise<MultiPack>
    addState(packId: string, request: NewStateRequest): Promise<Instance>
    switchState(packId: string, stateId: string): Promise<MultiPack>
    rename(packId: string, name: string): Promise<MultiPack>
    renameState(stateId: string, stateName: string): Promise<Instance>
    removeState(stateId: string): Promise<void>
    dissolve(packId: string): Promise<void>
  }
  updates: {
    info(): Promise<UpdateInfo>
    check(): Promise<UpdateInfo>
    download(): Promise<UpdateInfo>
    install(): Promise<void>
  }
  news: {
    latest(): Promise<NewsItem[]>
  }
  doctor: {
    last(instanceId: string): Promise<Diagnosis | null>
    /** Re-reads logs/ and crash-reports/ of the last run. */
    analyzeLastRun(instanceId: string): Promise<Diagnosis | null>
    analyzeText(instanceId: string, text: string): Promise<Diagnosis>
    preflight(instanceId: string): Promise<Diagnosis | null>
    applyFixes(diagnosisId: string, actions: FixAction[], relaunch: boolean): Promise<FixResult>
    startBisect(instanceId: string): Promise<void>
    cancelBisect(): Promise<void>
    bisectState(): Promise<BisectState | null>
  }
  graphics: {
    detect(): Promise<GraphicsInfo>
    /** Does this instance's Minecraft version have the Vulkan/OpenGL switch? */
    hasChoice(instanceId: string): Promise<boolean>
  }
  dev: {
    getProfile(instanceId: string): Promise<DevProfile>
    saveProfile(instanceId: string, patch: Partial<DevProfile>): Promise<DevProfile>
    pickProject(instanceId: string): Promise<DevProfile>
    inspectProject(dir: string): Promise<DevProjectInfo>
    build(instanceId: string): Promise<void>
    cancelBuild(): Promise<void>
    deploy(instanceId: string): Promise<DevProfile>
    buildAndRun(instanceId: string): Promise<void>
    restart(instanceId: string): Promise<void>
    inspectMods(instanceId: string): Promise<ModJarInfo[]>
    listWorlds(instanceId: string): Promise<string[]>
    openFolder(instanceId: string, which: 'mods' | 'config' | 'logs' | 'crash-reports' | 'mixin' | 'project'): Promise<void>
  }
  share: {
    /** Code for the whole instance, or for one mod (file name in mods/). */
    createCode(instanceId: string, fileName?: string): Promise<ShareResult>
    /** Saves the instance with configs as a .bbpack file; null = cancelled. */
    saveFile(instanceId: string): Promise<string | null>
    preview(code: string): Promise<SharePreview>
    /** Pack code → new instance; mod code → installs into targetInstanceId. */
    importCode(code: string, targetInstanceId?: string): Promise<ShareImportResult>
    openFile(): Promise<{ path: string; preview: SharePreview } | null>
    importFile(path: string): Promise<ShareImportResult>
    /** Downloads the pack of a «Рекомендуемые» entry (with its world). */
    installFeatured(featuredId: string): Promise<ShareImportResult>
  }
  playtime: {
    get(): Promise<Playtime>
  }
  server: {
    /** Only online/players/version — no instance needed (home page list). */
    ping(address: string): Promise<ServerStatus>
    /** Pings the server and compares version/mods with the instance (publishes a diagnosis when they differ). */
    check(instanceId: string, address: string): Promise<ServerStatus>
  }
  tasks: {
    list(): Promise<TaskState[]>
  }
  /** More launchers: other games' launchers installed from zips, shown in place of the Minecraft UI. */
  launchers: {
    list(): Promise<LauncherInfo[]>
    /** Picks a zip, asks for confirmation and installs it; null = cancelled. */
    installZip(): Promise<LauncherInfo | null>
    remove(id: string): Promise<LauncherInfo[]>
    activate(id: string): Promise<Settings>
    setIcon(id: string, key: string): Promise<Settings>
    /** Window/taskbar icon of the active launcher (PNG data URL drawn by the renderer). */
    setWindowIcon(dataUrl: string): Promise<void>
    /** A call from a launcher's frame through the bridge (see main/launchers/launcherBridge.ts). */
    bridge(id: string, method: string, args: unknown[]): Promise<unknown>
  }
  /** «Рамка для программ»: another program's window inside a frame of BigBuncher (Windows). */
  embed: {
    list(): Promise<EmbeddableWindow[]>
    attach(slot: string, hwnd: string): Promise<EmbedState>
    /** Gives the program its own window back. */
    detach(slot: string): Promise<EmbedState>
    /** Frame rect in physical px inside the window; null = the frame is not on screen (the program is hidden). */
    setFrame(slot: string, rect: EmbedRect | null): Promise<void>
    state(slot: string): Promise<EmbedState>
  }
  /** «Дополнения»: plugins found on the PC, sharing, templates, the editor with live preview. */
  addons: {
    available(): Promise<AvailableAddon[]>
    /** Installs zips from available() without asking again (the player ticked them). */
    installFiles(files: string[]): Promise<LauncherInfo[]>
    /** Save dialog → zip of the installed plugin; null = cancelled. */
    exportZip(id: string): Promise<string | null>
    templates(): Promise<AddonTemplate[]>
    /** template: an id from templates() or "copy:<installed id>". */
    create(template: string, name: string): Promise<LauncherInfo>
    listFiles(id: string): Promise<AddonFile[]>
    readFile(id: string, path: string): Promise<string>
    writeFile(id: string, path: string, text: string): Promise<void>
    openFolder(id: string): Promise<void>
    /** Writes ИНСТРУКЦИЯ-ДЛЯ-ИИ.md into the plugin folder and shows it; returns the path. */
    guide(id: string): Promise<string>
    /** Plugins whose interface is on screen; their saved files send addonChanged. */
    watch(ids: string[]): Promise<void>
  }
}

export interface ShareImportResult {
  instance: Instance
  failed: string[]
}

type MethodNames<T> = { [K in keyof T]: ReadonlyArray<keyof T[K] & string> }

export const API_METHODS: MethodNames<BigBuncherApi> = {
  window: ['minimize', 'toggleMaximize', 'close'],
  system: ['openPath', 'openExternal', 'pickDirectory', 'pickFile', 'totalMemoryMb', 'appVersion'],
  settings: ['get', 'update', 'detectJava'],
  accounts: ['list', 'addOffline', 'loginMicrosoft', 'remove', 'select'],
  versions: ['listMinecraft', 'listLoaderVersions', 'listLoaderGameVersions'],
  instances: ['list', 'create', 'rename', 'remove', 'repair', 'openFolder', 'select'],
  game: ['launch', 'stop', 'state'],
  mods: ['providers', 'search', 'install', 'listInstalled', 'setEnabled', 'remove', 'addFromFile', 'installDownloaded', 'openFolder'],
  skins: ['list', 'importFile', 'importByUsername', 'save', 'remove', 'applyToAccount', 'exportFile', 'defaultSkin'],
  resourcepacks: ['listShared', 'addShared', 'removeShared', 'setAutoEnable', 'listForInstance', 'addToInstance', 'removeFromInstance', 'openSharedFolder', 'openInstanceFolder'],
  multipacks: ['list', 'create', 'addState', 'switchState', 'rename', 'renameState', 'removeState', 'dissolve'],
  updates: ['info', 'check', 'download', 'install'],
  news: ['latest'],
  doctor: ['last', 'analyzeLastRun', 'analyzeText', 'preflight', 'applyFixes', 'startBisect', 'cancelBisect', 'bisectState'],
  graphics: ['detect', 'hasChoice'],
  dev: ['getProfile', 'saveProfile', 'pickProject', 'inspectProject', 'build', 'cancelBuild', 'deploy', 'buildAndRun', 'restart', 'inspectMods', 'listWorlds', 'openFolder'],
  share: ['createCode', 'saveFile', 'preview', 'importCode', 'openFile', 'importFile', 'installFeatured'],
  server: ['check', 'ping'],
  playtime: ['get'],
  tasks: ['list'],
  launchers: ['list', 'installZip', 'remove', 'activate', 'setIcon', 'setWindowIcon', 'bridge'],
  embed: ['list', 'attach', 'detach', 'setFrame', 'state'],
  addons: ['available', 'installFiles', 'exportZip', 'templates', 'create', 'listFiles', 'readFile', 'writeFile', 'openFolder', 'guide', 'watch']
}

/** Push events from main to renderer. */
export interface AppEvents {
  task: TaskState
  game: GameState
  /** In-process only; windows get these lines batched as `gameLogs` (a modded game prints hundreds per second). */
  gameLog: GameLogLine
  gameLogs: GameLogLine[]
  accountsChanged: Account[]
  instancesChanged: Instance[]
  settingsChanged: Settings
  multiPacksChanged: MultiPack[]
  update: UpdateInfo
  diagnosis: Diagnosis
  bisect: BisectState
  /** In-process only; windows get `devLogs` batches. */
  devLog: DevLogLine
  devLogs: DevLogLine[]
  launchersChanged: LauncherInfo[]
  downloadedMod: DownloadedFile
  playtime: Playtime
  /** A watched plugin's html/css/js/json was saved — reload its interface. */
  addonChanged: { id: string; file: string }
  embed: EmbedState
}

export type AppEventName = keyof AppEvents

export const EVENT_CHANNEL_PREFIX = 'event:'

/** Shape exposed on `window.bigbuncher` by the preload script. */
export type ExposedApi = BigBuncherApi & {
  on<E extends AppEventName>(event: E, listener: (payload: AppEvents[E]) => void): () => void
}
