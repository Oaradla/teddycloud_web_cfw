import React from "react";
import { useTranslation } from "react-i18next";
import { Input, Modal, Typography } from "antd";

import { Record } from "../../../../types/fileBrowserTypes";
import { DirectoryTreeApi } from "../../common/hooks/useDirectoryTree";
import { DirectoryTreeSelect } from "../../common/elements/DirectoryTreeSelect";

const { Paragraph } = Typography;

interface TapCopyModalProps {
    record: Record | null;
    name: string;
    setName: (name: string) => void;
    copying: boolean;
    directoryTree: DirectoryTreeApi;
    mayWrite: (folder: string) => boolean;
    hasTarget: boolean;
    onConfirm: () => void;
    onCancel: () => void;
}

const TapCopyModal: React.FC<TapCopyModalProps> = ({
    record,
    name,
    setName,
    copying,
    directoryTree,
    mayWrite,
    hasTarget,
    onConfirm,
    onCancel,
}) => {
    const { t } = useTranslation();

    return (
        <Modal
            open={!!record}
            title={t("fileBrowser.tapCopy.title", { file: record?.name ?? "" })}
            okText={t("fileBrowser.tapCopy.confirm")}
            cancelText={t("fileBrowser.tafSplit.cancel")}
            onOk={onConfirm}
            onCancel={onCancel}
            confirmLoading={copying}
            okButtonProps={{ disabled: !hasTarget || !name.trim() }}
            cancelButtonProps={{ disabled: copying }}
        >
            <Paragraph>{t("fileBrowser.tapCopy.description")}</Paragraph>
            <Paragraph>
                {t("fileBrowser.tapCopy.target")}
                <DirectoryTreeSelect
                    directoryTree={directoryTree}
                    isSelectable={mayWrite}
                    placeholder={t("fileBrowser.tafSplit.targetPlaceholder")}
                    disabled={copying}
                    style={{ width: "100%" }}
                />
            </Paragraph>
            <Paragraph>
                {t("fileBrowser.tapCopy.name")}
                <Input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    disabled={copying}
                    suffix=".tap"
                />
            </Paragraph>
        </Modal>
    );
};

export default TapCopyModal;
