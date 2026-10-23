import React, { useState } from "react";
import TemplateConfiguration from "../components/TemplateConfiguration";
import LiveCertificatePreview from "../components/LiveCertificatePreview";
import PreviewToolbar from "../components/PreviewToolbar";
import { useCertificateTemplate } from "../hooks/useCertificateTemplate";

const CertificateTemplatePage = () => {
  const certificate = useCertificateTemplate();
  const { templateData, isLoading } = certificate;
  const [zoomLevel, setZoomLevel] = useState(1);

  const handleZoomIn = () => {
    setZoomLevel((prev) => Math.min(prev + 0.1, 2));
  };

  const handleZoomOut = () => {
    setZoomLevel((prev) => Math.max(prev - 0.1, 0.5));
  };

  const handleDownload = () => {
    window.print();
  };

  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center">
        Loading template editor...
      </div>
    );
  }

  return (
    <div className="flex h-[calc(100vh-64px)] w-full overflow-hidden bg-white">
      {/* Print Specific CSS to ensure ONLY the certificate is exported/printed */}
      <style>{`
        @media print {
          @page {
            size: landscape;
            margin: 0;
          }
          html, body {
            margin: 0 !important;
            padding: 0 !important;
            background: #ffffff !important;
            width: 100% !important;
            height: 100% !important;
            overflow: hidden !important;
          }
          /* Hide all application shells, sidebars, headers, toolbars, and controls */
          body * {
            visibility: hidden !important;
          }
          /* Only the certificate container and its contents are made visible */
          #certificate-print-root,
          #certificate-print-root * {
            visibility: visible !important;
          }
          #certificate-print-root {
            position: fixed !important;
            left: 50% !important;
            top: 50% !important;
            transform: translate(-50%, -50%) !important;
            margin: 0 !important;
            padding: 0 !important;
            box-shadow: none !important;
            background-color: transparent !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          aside, header, nav, .mentor-shell > aside, .mentor-shell > div > header {
            display: none !important;
          }
        }
      `}</style>

      {/* Left Panel */}
      <div className="flex w-[420px] flex-col border-r border-gray-200 bg-white shadow-sm z-10 print:hidden">
        <div className="border-b p-6">
          <h1 className="text-xl font-bold text-gray-900">
            Template Configuration
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Design your premium completion certificate.
          </p>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          <TemplateConfiguration
            templateData={templateData}
            certificate={certificate}
          />
        </div>
      </div>

      {/* Right Panel */}
      <div className="relative flex-1 overflow-hidden bg-[#283142]">
        <div className="absolute top-6 left-6 right-6 z-20 print:hidden">
          <PreviewToolbar
            onZoomIn={handleZoomIn}
            onZoomOut={handleZoomOut}
            onDownload={handleDownload}
          />
        </div>

        <div className="flex h-full w-full items-center justify-center overflow-auto p-12">
          <div
            id="certificate-print-root"
            className="transition-transform duration-300"
            style={{
              transform: `scale(${zoomLevel})`,
              transformOrigin: "center center",
            }}
          >
            <LiveCertificatePreview data={templateData} />
          </div>
        </div>
      </div>
    </div>
  );
};

export default CertificateTemplatePage;