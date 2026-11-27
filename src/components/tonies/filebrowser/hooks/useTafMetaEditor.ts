import { useCallback, useState } from "react";

import { TeddyCloudApi } from "../../../../api";
import { defaultAPIConfig } from "../../../../config/defaultApiConfig";
import { Record } from "../../../../types/fileBrowserTypes";
import { findTapModel } from "../../encoder/utils/coverModel";
import type { CustomModelEditorAudioSource } from "../../custommodel/CustomModelEditor";

type UseTafMetaEditorArgs = {
    special: string;
    setRebuildList: React.Dispatch<React.SetStateAction<boolean>>;
};

const api = new TeddyCloudApi(defaultAPIConfig());

const isTap = (record: Record) => record.name.toLowerCase().endsWith(".tap");

/** a TAF by its header, a playlist by its own audio id */
export const hasTafMeta = (record: Record) =>
    !record.isDir &&
    (isTap(record) || (record.tafHeader?.audioId != null && !!record.tafHeader?.sha1Hash));

/** audio id of a playlist and the hash its custom model has with it (none yet: empty) */
const tapAudio = async (libraryPath: string) => {
    const url = `/content/${libraryPath.split("/").map(encodeURIComponent).join("/")}?special=library`;
    const tap = await (await api.apiGetTeddyCloudApiRaw(url)).json();
    const audioId = String(tap?.audio_id ?? "");
    const model = audioId ? await findTapModel(audioId) : undefined;
    const i = model?.audio_id?.indexOf(audioId) ?? -1;
    return { audioId, hash: i >= 0 ? (model?.hash?.[i] ?? "") : "" };
};

export const useTafMetaEditor = ({ special, setRebuildList }: UseTafMetaEditorArgs) => {
    const [isTafMetaEditorModalOpen, setIsTafMetaEditorModalOpen] = useState(false);
    const [tafMetaAudioSource, setTafMetaAudioSource] = useState<CustomModelEditorAudioSource>();

    const openTafMetaEditor = useCallback(
        async (path: string, record: Record) => {
            if (!hasTafMeta(record)) return;
            const decodedPath = path
                .split("/")
                .filter(Boolean)
                .map((segment) => decodeURIComponent(segment))
                .join("/");
            const audio = isTap(record)
                ? await tapAudio(`${decodedPath ? `${decodedPath}/` : ""}${record.name}`).catch(
                      () => null,
                  )
                : {
                      audioId: String(record.tafHeader.audioId).trim(),
                      hash: String(record.tafHeader.sha1Hash).trim(),
                  };
            if (!audio?.audioId) return;
            setTafMetaAudioSource({
                fileName: record.name,
                audioId: audio.audioId,
                hash: audio.hash,
                path:
                    special === "library"
                        ? `lib://${decodedPath ? `${decodedPath}/` : ""}${record.name}`
                        : undefined,
                trackSeconds: record.tafHeader?.trackSeconds,
                lengthSeconds: record.tafHeader?.lengthSeconds,
                tonieInfo: record.tonieInfo,
            });
            setIsTafMetaEditorModalOpen(true);
        },
        [special],
    );

    const closeTafMetaEditor = useCallback(() => {
        setIsTafMetaEditorModalOpen(false);
    }, []);

    const onTafMetaSaved = useCallback(() => {
        setRebuildList((prev) => !prev);
    }, [setRebuildList]);

    return {
        isTafMetaEditorModalOpen,
        tafMetaAudioSource,
        openTafMetaEditor,
        closeTafMetaEditor,
        onTafMetaSaved,
    };
};
