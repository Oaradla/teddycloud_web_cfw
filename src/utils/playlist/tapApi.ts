import { TeddyCloudApi } from "../../api";
import { defaultAPIConfig } from "../../config/defaultApiConfig";
import {
    buildSuggestedModel,
    normalizeEntryFromApi,
} from "../../components/tonies/custommodel/utils/customModelEditorUtils";

const api = new TeddyCloudApi(defaultAPIConfig());

export interface TapBuildResult {
    /** the playlist TAF is up to date */
    built: boolean;
    /** all files are TAFs, so the playlist TAF is put together without encoding */
    remux: boolean;
    filepath?: string;
    error?: string;
    /** the built TAF, which the file lists leave out */
    tafHeader?: { audioId: number; sha1Hash: string };
}

export interface TafSplitResult {
    /** library paths, without a leading slash */
    folder: string;
    tap: string;
    chapters: number;
    /** where the original moved to; not set when it stayed where it was */
    original?: string;
}

const libraryPath = (path: string) => path.replace(/^\/+/, "");

const post = async <T>(endpoint: string, body: string): Promise<T> => {
    const response = await api.apiPostTeddyCloudRaw(endpoint, body);
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
        throw new Error(data?.error || `${response.status} ${response.statusText}`);
    }
    return data as T;
};

/** puts the TAF of a playlist (path in the library) together again */
export const buildTap = (tapPath: string) =>
    post<TapBuildResult>(
        "/api/tapBuild?special=library",
        `path=${encodeURIComponent(libraryPath(tapPath))}`,
    );

/**
 * Writes every chapter of a TAF (path in the library) as a TAF of its own into a folder next
 * to it and creates a playlist there that puts them together into the original TAF again.
 * With a target folder the new folder goes there and the original stays where it is.
 */
export const splitTafToPlaylist = (tafPath: string, titles: string[] = [], target?: string) =>
    post<TafSplitResult>(
        "/api/tafSplit?special=library",
        [`path=${encodeURIComponent(libraryPath(tafPath))}`]
            .concat(titles.map((title) => `title=${encodeURIComponent(title)}`))
            .concat(target === undefined ? [] : [`target=${encodeURIComponent(target)}`])
            .join("&"),
    );

/**
 * Copies a playlist (paths in the library) into a folder: the audio files stay where they are,
 * the copy builds a TAF of its own. The original's custom model (picture, titles) goes along
 * under the copy's audio id; returns false when that failed because the copy could not be built.
 * model: the custom model the list shows for the original, if any.
 */
export async function copyTap(source: string, targetDir: string, fileName: string, model?: string) {
    const tap = await (await api.apiGetTeddyCloudApiRaw(`/library/${libraryPath(source)}`)).json();
    const dir = libraryPath(targetDir);
    const target = dir ? `${dir}/${fileName}` : fileName;
    const copy = {
        ...tap,
        audio_id: Math.floor(Date.now() / 1000),
        filepath: `lib://${target}.taf`,
    };
    const form = new FormData();
    form.append(
        fileName,
        new File([JSON.stringify(copy, null, 2)], fileName, { type: "application/json" }),
    );
    const saved = await api.apiPostTeddyCloudFormDataRaw(
        `/api/fileUpload?path=${encodeURIComponent("/" + dir)}&special=library`,
        form,
    );
    if (!saved.ok) throw new Error(`${saved.status} ${await saved.text().catch(() => "")}`);

    const custom = await (await api.apiGetTeddyCloudApiRaw("/api/toniesCustomJson")).json();
    const models = Array.isArray(custom) ? custom.map(normalizeEntryFromApi) : [];
    const original =
        models.find((m) => model && m.model === model) ??
        models.find((m) => m.audio_id?.includes(String(tap.audio_id)));
    if (!original) return true;
    // the picture is found by audio id and hash: those of the copy exist once it is built
    const header = (await buildTap(target).catch(() => null))?.tafHeader;
    if (!header) return false;
    const ids = [...new Set([String(header.audioId), String(copy.audio_id)])];
    const entry = {
        ...original,
        model: buildSuggestedModel(models),
        audio_id: ids,
        hash: ids.map(() => header.sha1Hash),
    };
    const response = await api.apiPostTeddyCloudRaw(
        "/api/toniesCustomJsonUpsert",
        JSON.stringify(entry),
        undefined,
        undefined,
        { "Content-Type": "application/json" },
    );
    if (!response.ok) throw new Error((await response.text()) || `HTTP ${response.status}`);
    return true;
}
