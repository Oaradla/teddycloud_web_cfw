import { useState } from "react";
import { useTranslation } from "react-i18next";

import { useTeddyCloud } from "../../../../provider/TeddyCloudProvider";
import { NotificationTypeEnum } from "../../../../types/teddyCloudNotificationTypes";
import { Record } from "../../../../types/fileBrowserTypes";
import { confirmReplace } from "../../../../utils/teddycloud/confirmReplace";
import { copyTap } from "../../../../utils/playlist/tapApi";
import { DirectoryTreeApi } from "../../common/hooks/useDirectoryTree";

interface UseTapCopyParams {
    path: string;
    /** picks the folder the copy goes into */
    directoryTree: DirectoryTreeApi;
    mayWrite: (folder: string) => boolean;
    onCopied: () => void;
}

/** copies a playlist into a folder of choice; the audio files stay, the picture goes along */
export function useTapCopy({ path, directoryTree, mayWrite, onCopied }: UseTapCopyParams) {
    const { t } = useTranslation();
    const { addNotification } = useTeddyCloud();

    const [tapCopyRecord, setTapCopyRecord] = useState<Record | null>(null);
    const [name, setName] = useState("");
    const [copying, setCopying] = useState(false);

    const trimSlashes = (folder: string) => folder.replace(/^\/+|\/+$/g, "");
    const target = directoryTree.treeNodeId
        ? trimSlashes(directoryTree.getPathFromNodeId(directoryTree.treeNodeId))
        : null;

    const openTapCopy = (record: Record) => {
        const file = `${path}/${record.name}`;
        const folder = trimSlashes(file.slice(0, file.lastIndexOf("/")));
        if (mayWrite(folder)) {
            directoryTree.selectNodeByFullPath(folder);
        } else {
            directoryTree.setTreeNodeId("");
        }
        setName(
            record.name
                .split("/")
                .pop()!
                .replace(/\.tap$/i, "") + " (2)",
        );
        setTapCopyRecord(record);
    };
    const closeTapCopy = () => {
        if (!copying) setTapCopyRecord(null);
    };

    const confirmTapCopy = async () => {
        if (!tapCopyRecord || target === null || !name.trim()) return;
        const fileName = `${name.trim().replace(/\.tap$/i, "")}.tap`;
        if (
            !(await confirmReplace(t, `path=${encodeURIComponent("/" + target)}&special=library`, [
                fileName,
            ]))
        )
            return;
        setCopying(true);
        try {
            const withPicture = await copyTap(
                `${path}/${tapCopyRecord.name}`,
                target,
                fileName,
                tapCopyRecord.tonieInfo?.model,
            );
            addNotification(
                withPicture ? NotificationTypeEnum.Success : NotificationTypeEnum.Warning,
                t("fileBrowser.tapCopy.success"),
                t(
                    withPicture
                        ? "fileBrowser.tapCopy.successDetails"
                        : "fileBrowser.tapCopy.noPicture",
                    {
                        file: fileName,
                        folder: "/" + target,
                    },
                ),
                t("fileBrowser.title"),
            );
            setTapCopyRecord(null);
            onCopied();
        } catch (err: any) {
            addNotification(
                NotificationTypeEnum.Error,
                t("fileBrowser.tapCopy.failed"),
                `${fileName}: ${err?.message ?? err}`,
                t("fileBrowser.title"),
            );
        } finally {
            setCopying(false);
        }
    };

    return {
        tapCopyRecord,
        name,
        setName,
        copying,
        target,
        openTapCopy,
        closeTapCopy,
        confirmTapCopy,
    };
}
