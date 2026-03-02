import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import Layout from "@/components/layout";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { useStore } from "@/lib/store";
import { Search, FileText, Download, Pin, AlertCircle, CheckCircle2, Clock, Filter, Eye, ChevronLeft } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";

interface VaultDocumentVersion {
  id: string;
  documentId: string;
  versionLabel: string;
  effectiveDate: string | null;
  objectPath: string;
  fileName: string;
  fileSize: number | null;
  isCurrent: number;
  uploadedAt: string | null;
}

interface VaultDocument {
  id: string;
  categoryId: string | null;
  title: string;
  description: string | null;
  isPinned: number;
  isRequired: number;
  scope: string;
  createdAt: string | null;
  updatedAt: string | null;
  locations: string[];
  currentVersion: VaultDocumentVersion | null;
}

interface VaultCategory {
  id: string;
  name: string;
  description: string | null;
  sortOrder: number | null;
}

interface Acknowledgement {
  id: string;
  documentId: string;
  versionId: string;
  staffId: string;
  acknowledgedAt: string | null;
}

export default function Vault() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { locations } = useStore();
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [filterType, setFilterType] = useState("all");
  const [selectedDoc, setSelectedDoc] = useState<VaultDocument | null>(null);
  const [detailVersions, setDetailVersions] = useState<VaultDocumentVersion[]>([]);

  const { data: documents = [] } = useQuery<VaultDocument[]>({
    queryKey: ["/api/vault/documents"],
  });

  const { data: categories = [] } = useQuery<VaultCategory[]>({
    queryKey: ["/api/vault/categories"],
  });

  const { data: acknowledgements = [] } = useQuery<Acknowledgement[]>({
    queryKey: ["/api/vault/acknowledgements"],
  });

  const { data: currentStaff } = useQuery<any>({
    queryKey: ["/api/vault/my-staff"],
  });

  const acknowledgeMutation = useMutation({
    mutationFn: async (data: { documentId: string; versionId: string; staffId: string }) => {
      const res = await apiRequest("POST", "/api/vault/acknowledgements", data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/vault/acknowledgements"] });
      toast({ title: "Acknowledged", description: "You have acknowledged this document." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to acknowledge document.", variant: "destructive" });
    },
  });

  const filteredDocs = useMemo(() => {
    let docs = documents;
    if (search) {
      const s = search.toLowerCase();
      docs = docs.filter(d => d.title.toLowerCase().includes(s) || (d.description || "").toLowerCase().includes(s));
    }
    if (categoryFilter !== "all") {
      docs = docs.filter(d => d.categoryId === categoryFilter);
    }
    if (filterType === "required") {
      docs = docs.filter(d => d.isRequired === 1);
    } else if (filterType === "pinned") {
      docs = docs.filter(d => d.isPinned === 1);
    }
    return docs;
  }, [documents, search, categoryFilter, filterType]);

  const pinnedDocs = documents.filter(d => d.isPinned === 1);
  const recentDocs = [...documents].sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || "")).slice(0, 5);

  const isAcknowledged = (doc: VaultDocument) => {
    if (!doc.currentVersion || !currentStaff) return false;
    return acknowledgements.some(a => a.versionId === doc.currentVersion!.id && a.staffId === currentStaff.id);
  };

  const handleViewDetail = async (doc: VaultDocument) => {
    setSelectedDoc(doc);
    try {
      const res = await fetch(`/api/vault/documents/${doc.id}`, { credentials: "include" });
      const data = await res.json();
      setDetailVersions(data.versions || []);
    } catch {
      setDetailVersions([]);
    }
  };

  const getCategoryName = (id: string | null) => {
    if (!id) return "Uncategorised";
    return categories.find(c => c.id === id)?.name || "Uncategorised";
  };

  const getLocationNames = (ids: string[]) => {
    return ids.map(id => locations.find(l => l.id === id)?.name || id).join(", ");
  };

  if (selectedDoc) {
    const acked = isAcknowledged(selectedDoc);
    return (
      <Layout>
        <div className="mb-6">
          <Button variant="ghost" onClick={() => setSelectedDoc(null)} data-testid="button-back-to-vault">
            <ChevronLeft className="w-4 h-4 mr-1" /> Back to Vault
          </Button>
        </div>
        <Card>
          <CardHeader>
            <div className="flex items-start justify-between">
              <div>
                <CardTitle className="text-xl flex items-center gap-2">
                  <FileText className="w-5 h-5" />
                  {selectedDoc.title}
                  {selectedDoc.isPinned === 1 && <Pin className="w-4 h-4 text-blue-500" />}
                  {selectedDoc.isRequired === 1 && <Badge variant="destructive" className="text-xs">Required</Badge>}
                </CardTitle>
                <CardDescription className="mt-1">{selectedDoc.description}</CardDescription>
                <div className="flex gap-2 mt-2 text-xs text-muted-foreground">
                  <span>Category: {getCategoryName(selectedDoc.categoryId)}</span>
                  <span>|</span>
                  <span>Scope: {selectedDoc.scope === "GLOBAL" ? "All Locations" : getLocationNames(selectedDoc.locations)}</span>
                </div>
              </div>
              <div className="flex gap-2">
                {selectedDoc.currentVersion && (
                  <a href={selectedDoc.currentVersion.objectPath} target="_blank" rel="noopener noreferrer">
                    <Button variant="outline" data-testid="button-download-doc">
                      <Download className="w-4 h-4 mr-2" /> Download
                    </Button>
                  </a>
                )}
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {selectedDoc.currentVersion && (
              <div className="flex items-center gap-4 text-sm text-muted-foreground">
                <span>Version: {selectedDoc.currentVersion.versionLabel}</span>
                {selectedDoc.currentVersion.effectiveDate && (
                  <span>Effective: {selectedDoc.currentVersion.effectiveDate}</span>
                )}
                <span>File: {selectedDoc.currentVersion.fileName}</span>
              </div>
            )}

            {selectedDoc.currentVersion && (() => {
              const fileName = selectedDoc.currentVersion.fileName?.toLowerCase() || "";
              const canPreview = fileName.endsWith(".pdf") || fileName.endsWith(".png") || fileName.endsWith(".jpg") || fileName.endsWith(".jpeg") || fileName.endsWith(".gif") || fileName.endsWith(".svg") || fileName.endsWith(".webp") || fileName.endsWith(".html") || fileName.endsWith(".txt");
              return canPreview ? (
                <div className="border rounded-lg overflow-hidden" style={{ height: "600px" }}>
                  <iframe
                    src={selectedDoc.currentVersion.objectPath}
                    className="w-full h-full"
                    title={selectedDoc.title}
                  />
                </div>
              ) : (
                <div className="border rounded-lg flex flex-col items-center justify-center py-16 px-4 text-center bg-muted/20">
                  <FileText className="w-16 h-16 text-muted-foreground mb-4" />
                  <h3 className="text-lg font-medium mb-2">Preview not available</h3>
                  <p className="text-sm text-muted-foreground mb-6 max-w-md">
                    This file type ({fileName.split(".").pop()?.toUpperCase()}) cannot be previewed in the browser. Please download the file to view it.
                  </p>
                  <a href={selectedDoc.currentVersion.objectPath} target="_blank" rel="noopener noreferrer">
                    <Button size="lg" data-testid="button-download-doc-inline">
                      <Download className="w-5 h-5 mr-2" /> Download {selectedDoc.currentVersion.fileName}
                    </Button>
                  </a>
                </div>
              );
            })()}

            {selectedDoc.isRequired === 1 && currentStaff && (
              <div className="flex items-center gap-4 p-4 border rounded-lg bg-muted/30">
                {acked ? (
                  <div className="flex items-center gap-2 text-green-600">
                    <CheckCircle2 className="w-5 h-5" />
                    <span className="font-medium">You have acknowledged this document</span>
                  </div>
                ) : (
                  <>
                    <AlertCircle className="w-5 h-5 text-orange-500" />
                    <span className="text-sm">This document requires your acknowledgement.</span>
                    <Button
                      onClick={() => {
                        if (selectedDoc.currentVersion && currentStaff) {
                          acknowledgeMutation.mutate({
                            documentId: selectedDoc.id,
                            versionId: selectedDoc.currentVersion.id,
                            staffId: currentStaff.id,
                          });
                        }
                      }}
                      disabled={acknowledgeMutation.isPending}
                      data-testid="button-acknowledge-doc"
                    >
                      I've Read & Understood
                    </Button>
                  </>
                )}
              </div>
            )}

            {detailVersions.length > 1 && (
              <div>
                <h3 className="font-semibold mb-2">Version History</h3>
                <div className="space-y-2">
                  {detailVersions.map(v => (
                    <div key={v.id} className="flex items-center justify-between p-2 border rounded text-sm">
                      <div className="flex items-center gap-2">
                        <span className="font-medium">{v.versionLabel}</span>
                        {v.isCurrent === 1 && <Badge variant="secondary" className="text-xs">Current</Badge>}
                        {v.effectiveDate && <span className="text-muted-foreground">Effective: {v.effectiveDate}</span>}
                      </div>
                      <span className="text-muted-foreground">{v.fileName}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-display font-bold uppercase tracking-tight">Operations & Compliance</h1>
          <p className="text-muted-foreground">View and acknowledge required documents</p>
        </div>
      </div>

      {pinnedDocs.length > 0 && (
        <div className="mb-6">
          <h2 className="text-lg font-semibold mb-3 flex items-center gap-2"><Pin className="w-4 h-4 text-blue-500" /> Pinned Essentials</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {pinnedDocs.map(doc => (
              <Card key={doc.id} className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => handleViewDetail(doc)} data-testid={`card-pinned-doc-${doc.id}`}>
                <CardContent className="p-4">
                  <div className="flex items-start gap-3">
                    <FileText className="w-5 h-5 text-blue-500 mt-0.5 flex-shrink-0" />
                    <div className="min-w-0">
                      <p className="font-medium text-sm truncate">{doc.title}</p>
                      <p className="text-xs text-muted-foreground mt-1">{getCategoryName(doc.categoryId)}</p>
                      {doc.isRequired === 1 && (
                        <div className="mt-1">
                          {isAcknowledged(doc) ? (
                            <Badge variant="outline" className="text-xs text-green-600 border-green-300">Acknowledged</Badge>
                          ) : (
                            <Badge variant="destructive" className="text-xs">Needs Acknowledgement</Badge>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      {recentDocs.length > 0 && (
        <div className="mb-6">
          <h2 className="text-lg font-semibold mb-3 flex items-center gap-2"><Clock className="w-4 h-4" /> Recently Updated</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {recentDocs.map(doc => (
              <Card key={doc.id} className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => handleViewDetail(doc)} data-testid={`card-recent-doc-${doc.id}`}>
                <CardContent className="p-4">
                  <div className="flex items-start gap-3">
                    <FileText className="w-5 h-5 text-muted-foreground mt-0.5 flex-shrink-0" />
                    <div className="min-w-0">
                      <p className="font-medium text-sm truncate">{doc.title}</p>
                      <p className="text-xs text-muted-foreground mt-1">{getCategoryName(doc.categoryId)} | Updated: {doc.updatedAt ? new Date(doc.updatedAt).toLocaleDateString('en-GB') : 'N/A'}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-lg">All Documents</CardTitle>
          <div className="flex flex-col sm:flex-row gap-3 mt-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Search documents..."
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="pl-9"
                data-testid="input-search-vault"
              />
            </div>
            <Select value={categoryFilter} onValueChange={setCategoryFilter}>
              <SelectTrigger className="w-full sm:w-[180px]" data-testid="select-vault-category">
                <SelectValue placeholder="All Categories" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Categories</SelectItem>
                {categories.map(c => (
                  <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={filterType} onValueChange={setFilterType}>
              <SelectTrigger className="w-full sm:w-[150px]" data-testid="select-vault-filter">
                <SelectValue placeholder="All" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All</SelectItem>
                <SelectItem value="required">Required Only</SelectItem>
                <SelectItem value="pinned">Pinned Only</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent>
          {filteredDocs.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">No documents found.</p>
          ) : (
            <div className="space-y-2">
              {filteredDocs.map(doc => (
                <div
                  key={doc.id}
                  className="flex items-center justify-between p-3 border rounded-lg hover:bg-muted/50 cursor-pointer transition-colors"
                  onClick={() => handleViewDetail(doc)}
                  data-testid={`row-vault-doc-${doc.id}`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <FileText className="w-5 h-5 text-muted-foreground flex-shrink-0" />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-sm truncate">{doc.title}</span>
                        {doc.isPinned === 1 && <Pin className="w-3 h-3 text-blue-500" />}
                        {doc.isRequired === 1 && <Badge variant="destructive" className="text-xs">Required</Badge>}
                      </div>
                      <p className="text-xs text-muted-foreground">{getCategoryName(doc.categoryId)} | {doc.currentVersion?.versionLabel || "No version"}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    {doc.isRequired === 1 && (
                      isAcknowledged(doc) ? (
                        <CheckCircle2 className="w-4 h-4 text-green-500" />
                      ) : (
                        <AlertCircle className="w-4 h-4 text-orange-500" />
                      )
                    )}
                    <Eye className="w-4 h-4 text-muted-foreground" />
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </Layout>
  );
}
