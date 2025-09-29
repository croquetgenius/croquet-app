import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Copy, QrCode, Users, Link, Check } from "lucide-react";
import QRCode from "qrcode";

interface MatchShareProps {
  isOpen: boolean;
  onClose: () => void;
  shareCode?: string;
  spectatorCount: number;
  onGenerateShareCode?: () => void;
  onDisableSharing?: () => void;
}

export default function MatchShare({
  isOpen,
  onClose,
  shareCode,
  spectatorCount,
  onGenerateShareCode,
  onDisableSharing
}: MatchShareProps) {
  const [copied, setCopied] = useState(false);
  const [qrCodeDataUrl, setQrCodeDataUrl] = useState<string | null>(null);
  const [qrCodeError, setQrCodeError] = useState<string | null>(null);
  
  const shareUrl = shareCode ? `${window.location.origin}/spectate/${shareCode}` : "";

  const handleCopyLink = async () => {
    if (shareUrl) {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      console.log("Share URL copied to clipboard");
    }
  };

  const handleGenerateCode = () => {
    if (onGenerateShareCode) {
      onGenerateShareCode();
      console.log("Share code generated");
    }
  };

  const handleDisableSharing = () => {
    if (onDisableSharing) {
      onDisableSharing();
      console.log("Sharing disabled");
    }
  };

  // Generate QR code when share URL is available
  useEffect(() => {
    if (shareUrl) {
      QRCode.toDataURL(shareUrl, {
        width: 200,
        margin: 1,
        color: {
          dark: '#000000',
          light: '#FFFFFF'
        }
      })
      .then((dataUrl) => {
        setQrCodeDataUrl(dataUrl);
        setQrCodeError(null);
      })
      .catch((error) => {
        console.error('Failed to generate QR code:', error);
        setQrCodeError('Failed to generate QR code');
        setQrCodeDataUrl(null);
      });
    } else {
      setQrCodeDataUrl(null);
      setQrCodeError(null);
    }
  }, [shareUrl]);

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Link className="w-5 h-5" />
            Share Match
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-6">
          {!shareCode ? (
            // Enable sharing
            <div className="text-center space-y-4">
              <div className="text-muted-foreground">
                Allow others to watch your croquet match in real-time
              </div>
              <Button 
                onClick={handleGenerateCode}
                className="w-full"
                data-testid="button-enable-sharing"
              >
                Enable Match Sharing
              </Button>
            </div>
          ) : (
            // Sharing enabled
            <div className="space-y-4">
              {/* Share Code */}
              <div className="space-y-2">
                <label className="text-sm font-medium">Share Code</label>
                <div className="flex items-center gap-2">
                  <Input 
                    value={shareCode} 
                    readOnly 
                    className="font-mono"
                    data-testid="share-code-display"
                  />
                  <Badge variant="secondary" className="whitespace-nowrap">
                    {shareCode}
                  </Badge>
                </div>
              </div>

              {/* Share URL */}
              <div className="space-y-2">
                <label className="text-sm font-medium">Share Link</label>
                <div className="flex items-center gap-2">
                  <Input 
                    value={shareUrl} 
                    readOnly 
                    className="text-xs"
                    data-testid="share-url-display"
                  />
                  <Button 
                    variant="outline" 
                    size="sm"
                    onClick={handleCopyLink}
                    data-testid="button-copy-link"
                  >
                    {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  </Button>
                </div>
              </div>

              {/* Spectator Count */}
              <div className="flex items-center justify-between p-3 bg-muted/50 rounded-md">
                <div className="flex items-center gap-2">
                  <Users className="w-4 h-4 text-muted-foreground" />
                  <span className="text-sm">Spectators</span>
                </div>
                <Badge variant="secondary" data-testid="spectator-count">
                  {spectatorCount}
                </Badge>
              </div>

              {/* QR Code */}
              <div className="flex items-center justify-center p-4 border rounded-lg bg-card">
                <div className="text-center space-y-2">
                  {qrCodeDataUrl ? (
                    <>
                      <img 
                        src={qrCodeDataUrl} 
                        alt="QR Code for match sharing"
                        className="mx-auto"
                        data-testid="qr-code-image"
                      />
                      <div className="text-sm text-muted-foreground">
                        Scan to view match on mobile
                      </div>
                    </>
                  ) : qrCodeError ? (
                    <>
                      <QrCode className="w-12 h-12 mx-auto text-destructive" />
                      <div className="text-sm text-destructive">
                        {qrCodeError}
                      </div>
                    </>
                  ) : (
                    <>
                      <QrCode className="w-12 h-12 mx-auto text-muted-foreground" />
                      <div className="text-sm text-muted-foreground">
                        Generating QR code...
                      </div>
                    </>
                  )}
                </div>
              </div>

              {/* Actions */}
              <div className="flex gap-2">
                <Button 
                  variant="outline" 
                  className="flex-1"
                  onClick={handleDisableSharing}
                  data-testid="button-disable-sharing"
                >
                  Disable Sharing
                </Button>
                <Button 
                  className="flex-1"
                  onClick={onClose}
                  data-testid="button-close-share"
                >
                  Done
                </Button>
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}