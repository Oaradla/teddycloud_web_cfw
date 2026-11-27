import React, { useEffect, useState } from "react";
import { Checkbox } from "antd";
import { Key } from "antd/es/table/interface";
import { useTranslation } from "react-i18next";

import ConfirmationDialog from "../../../common/modals/ConfirmationModal";
import { TeddyCloudApi } from "../../../../api";
import { NotificationTypeEnum } from "../../../../types/teddyCloudNotificationTypes";
import { Record } from "../../../../types/fileBrowserTypes";
import { useTeddyCloud } from "../../../../provider/TeddyCloudProvider";
import { defaultAPIConfig } from "../../../../config/defaultApiConfig";
import { RecordWithPath } from "../../../../utils/teddycloud/fetchTAFsInLibrary";

const api = new TeddyCloudApi(defaultAPIConfig());

interface DeleteFilesModalProps {
    special: string;
    overlay?: string;

    files: Record[] | RecordWithPath[];
    path: string;

    // multi selection
    selectedRowKeys: Key[];
    setSelectedRowKeys: React.Dispatch<React.SetStateAction<Key[]>>;

    // single delete
    singleOpen: boolean;
    fileToDelete: string | null;
    deletePath: string;
    deleteApiCall: string; // e.g. "?special=library&overlay=..."

    onCloseSingle: () => void;

    // multiple delete
    multipleOpen: boolean;
    onCloseMultiple: () => void;

    setRebuildList: React.Dispatch<React.SetStateAction<boolean>>;
}

const DeleteFilesModal: React.FC<DeleteFilesModalProps> = ({
    special,
    overlay,
    files,
    path,
    selectedRowKeys,
    setSelectedRowKeys,
    singleOpen,
    fileToDelete,
    deletePath,
    deleteApiCall,
    onCloseSingle,
    multipleOpen,
    onCloseMultiple,
    setRebuildList,
}) => {
    const { t } = useTranslation();
    const { addNotification, addLoadingNotification, closeLoadingNotification } = useTeddyCloud();
    // custom tonies used only by what is deleted
    const [orphans, setOrphans] = useState<string[]>([]);
    const [deleteOrphans, setDeleteOrphans] = useState(true);
    // tonies that play what is deleted
    const [users, setUsers] = useState<string[]>([]);
    const modelsQuery = orphans.length > 0 && deleteOrphans ? "&models=1" : "";

    const selectedFilePaths = () =>
        selectedRowKeys.flatMap((rowName) => {
            const file =
                files.find((f) => f.name === rowName) ||
                files.find((f) => "fullPath" in f && f.fullPath === rowName);
            if (!file) return [];
            return [
                path
                    ? decodeURIComponent(path) + "/" + file.name
                    : "fullPath" in file
                      ? "" + file.fullPath
                      : "/" + file.name,
            ];
        });

    useEffect(() => {
        setOrphans([]);
        setDeleteOrphans(true);
        setUsers([]);
        if (special !== "library" || (!singleOpen && !multipleOpen)) return;
        const paths = (singleOpen ? [deletePath] : selectedFilePaths()).map((p) =>
            p.replace(/^\/+/, ""),
        );
        let current = true;
        api.apiPostTeddyCloudRaw("/api/toniesCustomJsonOrphans", JSON.stringify(paths))
            .then((response) => (response.ok ? response.json() : []))
            .then((names) => current && Array.isArray(names) && setOrphans(names))
            .catch(() => undefined);
        api.apiGetTagIndexMergedAllOverlays(true)
            .then((tonies) => {
                const names = tonies
                    .filter((tonie) => {
                        const source = tonie.source?.startsWith("lib://")
                            ? tonie.source.slice(6)
                            : "";
                        return paths.some((p) => source === p || source.startsWith(p + "/"));
                    })
                    .map((tonie) => tonie.tonieInfo?.series || tonie.ruid);
                if (current) setUsers([...new Set(names)]);
            })
            .catch(() => undefined);
        return () => {
            current = false;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [singleOpen, multipleOpen]);

    const usedByNote = users.length
        ? " " + t("fileBrowser.deleteUsedBy", { names: users.join(", ") })
        : "";

    const orphansCheckbox =
        orphans.length > 0 ? (
            <Checkbox checked={deleteOrphans} onChange={(e) => setDeleteOrphans(e.target.checked)}>
                {t("fileBrowser.deleteOrphanModels", { n: orphans.length })}
            </Checkbox>
        ) : undefined;

    /** step: "2/5" when one of several files is deleted */
    const deleteFile = async (filePath: string, apiCall: string, step?: string) => {
        const key = "deletingFiles";
        const flagMultiple = !!step;

        addLoadingNotification(
            key,
            step
                ? `${t("fileBrowser.messages.deleting")} ${step}`
                : t("fileBrowser.messages.deleting"),
            t("fileBrowser.messages.deletingDetails", {
                file: filePath,
            }),
        );

        try {
            const deleteUrl = `/api/fileDelete${apiCall}`;
            const response = await api.apiPostTeddyCloudRaw(deleteUrl, filePath);
            const data = await response.text();

            if (!flagMultiple) {
                closeLoadingNotification(key);
            }

            if (data === "OK") {
                addNotification(
                    NotificationTypeEnum.Success,
                    t("fileBrowser.messages.deleteSuccessful"),
                    t("fileBrowser.messages.deleteSuccessfulDetails", {
                        file: filePath.split("/").slice(-1),
                    }),
                    t("fileBrowser.title"),
                );
            } else {
                addNotification(
                    NotificationTypeEnum.Error,
                    t("fileBrowser.messages.deleteFailed"),
                    `${t("fileBrowser.messages.deleteFailedDetails", {
                        file: filePath.split("/").slice(-1),
                    })}: ${data}`,
                    t("fileBrowser.title"),
                );
            }
        } catch (error) {
            if (!flagMultiple) {
                closeLoadingNotification(key);
            }
            addNotification(
                NotificationTypeEnum.Error,
                t("fileBrowser.messages.deleteFailed"),
                `${t("fileBrowser.messages.deleteFailedDetails", {
                    file: filePath.split("/").slice(-1),
                })}: ${error}`,
                t("fileBrowser.title"),
            );
        }
    };

    const handleConfirmSingleDelete = async () => {
        if (!deletePath || !deleteApiCall) {
            onCloseSingle();
            return;
        }
        // the loading notification shows the progress, the dialog need not wait
        onCloseSingle();
        await deleteFile(deletePath, deleteApiCall + modelsQuery);
        setRebuildList((prev) => !prev);
    };

    const handleConfirmMultipleDelete = async () => {
        if (selectedRowKeys.length === 0) {
            addNotification(
                NotificationTypeEnum.Warning,
                t("fileBrowser.messages.noRowsSelected"),
                t("fileBrowser.messages.noRowsSelectedForDeletion"),
                t("fileBrowser.title"),
            );
            return;
        }

        const key = "deletingFiles";
        addLoadingNotification(
            key,
            t("fileBrowser.messages.deleting"),
            t("fileBrowser.messages.deleting"),
        );

        const apiCall =
            "?special=" + special + (overlay ? `&overlay=${overlay}` : "") + modelsQuery;
        const filePaths = selectedFilePaths();
        onCloseMultiple();
        for (const [i, filePath] of filePaths.entries()) {
            await deleteFile(filePath, apiCall, `${i + 1}/${filePaths.length}`);
        }

        closeLoadingNotification(key);
        setRebuildList((prev) => !prev);
        setSelectedRowKeys([]);
    };

    const handleCancelDelete = () => {
        onCloseSingle();
        onCloseMultiple();
    };

    // a folder goes with everything in it: say so
    const isFolder = (name: string | null) =>
        !!name &&
        files.some((f) => (f.name === name || ("fullPath" in f && f.fullPath === name)) && f.isDir);
    const foldersSelected = selectedRowKeys.some((key) => isFolder(key.toString()));

    return (
        <>
            <ConfirmationDialog
                title={t("fileBrowser.confirmDeleteModal")}
                open={singleOpen}
                okText={t("fileBrowser.delete")}
                cancelText={t("fileBrowser.cancel")}
                content={
                    isFolder(fileToDelete)
                        ? t("fileBrowser.confirmDeleteFolderDialog", { fileToDelete }) + usedByNote
                        : t("fileBrowser.confirmDeleteDialog", { fileToDelete }) + usedByNote
                }
                contentDetails={orphansCheckbox}
                handleOk={handleConfirmSingleDelete}
                handleCancel={handleCancelDelete}
            />
            <ConfirmationDialog
                title={t("fileBrowser.confirmDeleteModal")}
                open={multipleOpen}
                okText={t("fileBrowser.delete")}
                cancelText={t("fileBrowser.cancel")}
                content={
                    t("fileBrowser.confirmMultipleDeleteDialog") +
                    (foldersSelected ? " " + t("fileBrowser.confirmDeleteFoldersNote") : "") +
                    usedByNote
                }
                contentDetails={
                    <>
                        <ul style={{ maxHeight: "calc(1.5em * 5)", overflowY: "auto" }}>
                            {selectedRowKeys.map((key, index) => (
                                <li key={index}>{key.toString()}</li>
                            ))}
                        </ul>
                        {orphansCheckbox}
                    </>
                }
                handleOk={handleConfirmMultipleDelete}
                handleCancel={handleCancelDelete}
            />
        </>
    );
};

export default DeleteFilesModal;
