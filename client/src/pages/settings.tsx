
import Layout from "@/components/layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { SUPPORTED_LANGUAGES } from "@/i18n";
import { Belt, Location, LocationSchedule } from "@/lib/mock-data";
import { awardTypesApi, awardSettingsApi, programmesApi, paymentLinksApi, starLevelsApi, starRewardsApi, beltRequirementsApi, beltRanksApi, stylesApi, beltSystemsApi, type AwardType, type AwardSettings, type Programme, type PaymentLink, type StarLevel, type StarReward, type BeltRequirement, type BeltRank, type Style, type BeltSystem } from "@/lib/api";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Plus, Trash2, MapPin, Edit, X, Clock, Image as ImageIcon, CreditCard, Building2, Users, CheckCircle2, AlertCircle, Loader2, ExternalLink, Eye, EyeOff, GripVertical, Award, Star } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { BeltBadge } from "@/components/belt-badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useStore } from "@/lib/store";
import { DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors, DragEndEvent } from '@dnd-kit/core';
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

interface IntegrationSetting {
  id?: string;
  provider: string;
  apiKey: string | null;
  secretKey: string | null;
  webhookSecret: string | null;
  isEnabled: boolean;
  isConfigured: boolean;
  lastTestedAt: string | null;
  metadata?: string | null;
}

function SortableBeltRow({ belt, onEdit, onDelete }: { belt: Belt; onEdit: (belt: Belt) => void; onDelete: (id: string) => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: belt.id });
  
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  return (
    <TableRow ref={setNodeRef} style={style} className={isDragging ? "bg-muted" : ""}>
      <TableCell className="w-10">
        <button {...attributes} {...listeners} className="cursor-grab active:cursor-grabbing p-1 hover:bg-secondary rounded">
          <GripVertical className="w-4 h-4 text-muted-foreground" />
        </button>
      </TableCell>
      <TableCell className="font-medium">{belt.name}</TableCell>
      <TableCell>
        <BeltBadge color={belt.color} secondaryColor={belt.secondaryColor} stripe={belt.stripe} stripeCount={belt.stripeCount || 0} className="px-6 py-2" />
      </TableCell>
      <TableCell className="text-right">
        <Button 
          variant="ghost" 
          size="icon" 
          className="text-muted-foreground hover:text-primary"
          onClick={() => onEdit(belt)}
        >
          <Edit className="w-4 h-4" />
        </Button>
        <Button 
          variant="ghost" 
          size="icon" 
          className="text-muted-foreground hover:text-destructive"
          onClick={() => onDelete(belt.id)}
        >
          <Trash2 className="w-4 h-4" />
        </Button>
      </TableCell>
    </TableRow>
  );
}

export default function Settings() {
  const { toast } = useToast();
  const { locations, addLocation: storeAddLocation, updateLocation: storeUpdateLocation, deleteLocation: storeDeleteLocation, refreshSchoolProfile, externalLinks, refreshExternalLinks, beltRanks, refreshBeltRanks } = useStore();
  const [belts, setBelts] = useState<Belt[]>([]);
  const [loadingBelts, setLoadingBelts] = useState(false);
  
  // Sync belts from store
  useEffect(() => {
    if (beltRanks && beltRanks.length > 0) {
      setBelts(beltRanks.map(br => ({
        id: br.id,
        name: br.name,
        color: br.color,
        secondaryColor: br.secondaryColor || undefined,
        stripe: br.stripe || undefined,
        stripeCount: br.stripeCount || 0,
      })));
    }
  }, [beltRanks]);
  const [deleteConfirm, setDeleteConfirm] = useState<{ id: string; name: string } | null>(null);

  const [beltRequirements, setBeltRequirements] = useState<BeltRequirement[]>([]);
  const [loadingBeltRequirements, setLoadingBeltRequirements] = useState(false);
  const [isAddRequirementOpen, setIsAddRequirementOpen] = useState(false);
  const [editingRequirement, setEditingRequirement] = useState<BeltRequirement | null>(null);
  const [reqBeltRankId, setReqBeltRankId] = useState("");
  const [reqAttendanceCount, setReqAttendanceCount] = useState(0);
  const [reqWorkshopCount, setReqWorkshopCount] = useState(0);
  const [reqAttendanceWindow, setReqAttendanceWindow] = useState(0);
  const [reqWorkshopWindow, setReqWorkshopWindow] = useState(0);
  const [reqThreshold, setReqThreshold] = useState(80);
  const [savingRequirement, setSavingRequirement] = useState(false);

  // Styles State
  const [stylesList, setStylesList] = useState<Style[]>([]);
  const [loadingStyles, setLoadingStyles] = useState(false);
  const [isAddStyleOpen, setIsAddStyleOpen] = useState(false);
  const [editingStyle, setEditingStyle] = useState<Style | null>(null);
  const [styleName, setStyleName] = useState("");
  const [savingStyle, setSavingStyle] = useState(false);

  // Belt Systems State
  const [beltSystemsList, setBeltSystemsList] = useState<BeltSystem[]>([]);
  const [loadingBeltSystems, setLoadingBeltSystems] = useState(false);
  const [selectedStyleId, setSelectedStyleId] = useState<string | null>(null);
  const [isAddBeltSystemOpen, setIsAddBeltSystemOpen] = useState(false);
  const [editingBeltSystem, setEditingBeltSystem] = useState<BeltSystem | null>(null);
  const [beltSystemName, setBeltSystemName] = useState("");
  const [savingBeltSystem, setSavingBeltSystem] = useState(false);

  const [selectedBeltSystemForBelts, setSelectedBeltSystemForBelts] = useState<BeltSystem | null>(null);
  const [beltRanksForSystem, setBeltRanksForSystem] = useState<BeltRank[]>([]);
  const [loadingBeltRanksForSystem, setLoadingBeltRanksForSystem] = useState(false);
  const [isAddBeltRankOpen, setIsAddBeltRankOpen] = useState(false);
  const [editingBeltRank, setEditingBeltRank] = useState<BeltRank | null>(null);
  const [beltRankName, setBeltRankName] = useState("");
  const [beltRankColor, setBeltRankColor] = useState("#FFFFFF");
  const [beltRankSecondaryColor, setBeltRankSecondaryColor] = useState<string | null>(null);
  const [beltRankStripe, setBeltRankStripe] = useState<string | null>(null);
  const [beltRankStripeCount, setBeltRankStripeCount] = useState(0);
  const [savingBeltRank, setSavingBeltRank] = useState(false);

  // Drag and drop sensors for belt reordering
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const handleBeltDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      const oldIndex = belts.findIndex((item) => item.id === active.id);
      const newIndex = belts.findIndex((item) => item.id === over.id);
      const reordered = arrayMove(belts, oldIndex, newIndex);
      setBelts(reordered);
      
      try {
        await beltRanksApi.reorder(reordered.map(b => b.id));
        toast({
          title: "Belt Order Updated",
          description: "The belt ranking order has been saved.",
        });
      } catch (error) {
        toast({
          title: "Error",
          description: "Failed to save belt order.",
          variant: "destructive",
        });
      }
    }
  };
  
  // Belt State
  const [isAddBeltOpen, setIsAddBeltOpen] = useState(false);
  const [isEditBeltOpen, setIsEditBeltOpen] = useState(false);
  const [editingBelt, setEditingBelt] = useState<Belt | null>(null);
  const [newBeltName, setNewBeltName] = useState("");
  const [newBeltColor, setNewBeltColor] = useState("white");
  const [newBeltSecondaryColor, setNewBeltSecondaryColor] = useState("none");
  const [newBeltStripe, setNewBeltStripe] = useState("none");
  const [newBeltStripeCount, setNewBeltStripeCount] = useState(0);

  // Location State
  const [isAddLocationOpen, setIsAddLocationOpen] = useState(false);
  const [isEditLocationOpen, setIsEditLocationOpen] = useState(false);
  const [editingLocation, setEditingLocation] = useState<Location | null>(null);
  
  const [locationFormName, setLocationFormName] = useState("");
  const [locationFormAddress, setLocationFormAddress] = useState("");
  const [locationFormCountry, setLocationFormCountry] = useState("");
  const [locationFormLogo, setLocationFormLogo] = useState("");
  const [locationFormSchedule, setLocationFormSchedule] = useState<LocationSchedule[]>([]);

  // Schedule Entry State
  const [scheduleDay, setScheduleDay] = useState("Monday");
  const [scheduleTime, setScheduleTime] = useState("");
  const [scheduleActivity, setScheduleActivity] = useState("");

  // Integration State
  const [integrations, setIntegrations] = useState<IntegrationSetting[]>([]);
  const [loadingIntegrations, setLoadingIntegrations] = useState(true);
  const [savingProvider, setSavingProvider] = useState<string | null>(null);
  const [testingProvider, setTestingProvider] = useState<string | null>(null);
  const [showSecrets, setShowSecrets] = useState<Record<string, boolean>>({});

  // School Profile State
  const [schoolName, setSchoolName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [address, setAddress] = useState("");
  const [currency, setCurrency] = useState("USD");
  const [savingProfile, setSavingProfile] = useState(false);
  const [language, setLanguage] = useState("en");
  const [savingLanguage, setSavingLanguage] = useState(false);
  const { i18n, t } = useTranslation();
  
  // Integration form state
  const [stripeApiKey, setStripeApiKey] = useState("");
  const [stripeSecretKey, setStripeSecretKey] = useState("");
  const [gocardlessApiKey, setGocardlessApiKey] = useState("");
  const [gocardlessSecretKey, setGocardlessSecretKey] = useState("");
  const [gohighlevelApiKey, setGohighlevelApiKey] = useState("");
  const [gohighlevelLocationId, setGohighlevelLocationId] = useState("");

  // External Links State
  const [isAddLinkOpen, setIsAddLinkOpen] = useState(false);
  const [editingLink, setEditingLink] = useState<{ id: string; name: string; url: string } | null>(null);
  const [linkName, setLinkName] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [savingLink, setSavingLink] = useState(false);

  // Award Types State
  const [awardTypes, setAwardTypes] = useState<AwardType[]>([]);
  const [awardSettings, setAwardSettings] = useState<AwardSettings>({ accumulationPeriod: "monthly" });
  const [loadingAwards, setLoadingAwards] = useState(true);
  const [isAddAwardOpen, setIsAddAwardOpen] = useState(false);
  const [editingAward, setEditingAward] = useState<AwardType | null>(null);
  const [awardName, setAwardName] = useState("");
  const [awardPoints, setAwardPoints] = useState(1);
  const [savingAward, setSavingAward] = useState(false);
  const [savingAwardSettings, setSavingAwardSettings] = useState(false);

  // Task Stripe Types State
  interface TaskStripeType {
    id: string;
    name: string;
    colour: string;
    category: 'physical' | 'life_skills';
    description?: string | null;
    displayOrder?: number;
    isActive?: number;
  }
  const [taskStripeTypes, setTaskStripeTypes] = useState<TaskStripeType[]>([]);
  const [loadingTaskStripes, setLoadingTaskStripes] = useState(true);
  const [isAddTaskStripeOpen, setIsAddTaskStripeOpen] = useState(false);
  const [editingTaskStripe, setEditingTaskStripe] = useState<TaskStripeType | null>(null);
  const [taskStripeName, setTaskStripeName] = useState("");
  const [taskStripeColour, setTaskStripeColour] = useState("#3B82F6");
  const [taskStripeCategory, setTaskStripeCategory] = useState<'physical' | 'life_skills'>('physical');
  const [taskStripeDescription, setTaskStripeDescription] = useState("");
  const [savingTaskStripe, setSavingTaskStripe] = useState(false);

  // Programmes State
  const [programmesList, setProgrammesList] = useState<Programme[]>([]);
  const [loadingProgrammes, setLoadingProgrammes] = useState(true);
  const [isAddProgrammeOpen, setIsAddProgrammeOpen] = useState(false);
  const [editingProgramme, setEditingProgramme] = useState<Programme | null>(null);
  const [programmeName, setProgrammeName] = useState("");
  const [programmeDescription, setProgrammeDescription] = useState("");
  const [programmeBillingType, setProgrammeBillingType] = useState("monthly");
  const [programmeAmount, setProgrammeAmount] = useState("");
  const [programmeCurrency, setProgrammeCurrency] = useState("GBP");
  const [savingProgramme, setSavingProgramme] = useState(false);

  // Payment Links State
  const [paymentLinksList, setPaymentLinksList] = useState<PaymentLink[]>([]);
  const [loadingPaymentLinks, setLoadingPaymentLinks] = useState(true);
  const [isAddPaymentLinkOpen, setIsAddPaymentLinkOpen] = useState(false);
  const [editingPaymentLink, setEditingPaymentLink] = useState<PaymentLink | null>(null);
  const [paymentLinkName, setPaymentLinkName] = useState("");
  const [paymentLinkUrl, setPaymentLinkUrl] = useState("");
  const [paymentLinkDescription, setPaymentLinkDescription] = useState("");
  const [paymentLinkProgrammeId, setPaymentLinkProgrammeId] = useState<string>("none");
  const [savingPaymentLink, setSavingPaymentLink] = useState(false);

  // Star Levels State
  const [starLevels, setStarLevels] = useState<StarLevel[]>([]);
  const [loadingStarLevels, setLoadingStarLevels] = useState(true);
  const [savingStarLevels, setSavingStarLevels] = useState(false);

  // Star Rewards State (physical rewards at star levels)
  const [starRewards, setStarRewards] = useState<StarReward[]>([]);
  const [loadingStarRewards, setLoadingStarRewards] = useState(true);
  const [isAddStarRewardOpen, setIsAddStarRewardOpen] = useState(false);
  const [editingStarReward, setEditingStarReward] = useState<StarReward | null>(null);
  const [starRewardName, setStarRewardName] = useState("");
  const [starRewardDescription, setStarRewardDescription] = useState("");
  const [starRewardLevelId, setStarRewardLevelId] = useState("");
  const [savingStarReward, setSavingStarReward] = useState(false);

  // Notification Settings State
  const [newStudentNotification, setNewStudentNotification] = useState(true);
  const [attendanceAlerts, setAttendanceAlerts] = useState(false);
  const [savingNotifications, setSavingNotifications] = useState(false);
  const [loadingNotifications, setLoadingNotifications] = useState(true);

  const fetchBeltRequirements = async () => {
    setLoadingBeltRequirements(true);
    try {
      const data = await beltRequirementsApi.getAll();
      setBeltRequirements(data);
    } catch (error) {
      console.error('Failed to fetch belt requirements:', error);
    } finally {
      setLoadingBeltRequirements(false);
    }
  };

  useEffect(() => {
    fetchBeltRequirements();
    fetchStyles();
  }, []);

  const fetchStyles = async () => {
    setLoadingStyles(true);
    try {
      const data = await stylesApi.getAll();
      setStylesList(data);
      if (data.length > 0 && !selectedStyleId) {
        setSelectedStyleId(data[0].id);
      }
    } catch (error) {
      console.error('Failed to fetch styles:', error);
    } finally {
      setLoadingStyles(false);
    }
  };

  const fetchBeltSystems = async (styleId: string) => {
    setLoadingBeltSystems(true);
    try {
      const data = await beltSystemsApi.getAll(styleId);
      setBeltSystemsList(data);
    } catch (error) {
      console.error('Failed to fetch belt systems:', error);
    } finally {
      setLoadingBeltSystems(false);
    }
  };

  useEffect(() => {
    if (selectedStyleId) {
      fetchBeltSystems(selectedStyleId);
      setSelectedBeltSystemForBelts(null);
      setBeltRanksForSystem([]);
    }
  }, [selectedStyleId]);

  const handleSaveStyle = async () => {
    if (!styleName.trim()) {
      toast({ title: "Error", description: "Please enter a style name", variant: "destructive" });
      return;
    }
    setSavingStyle(true);
    try {
      if (editingStyle) {
        await stylesApi.update(editingStyle.id, { name: styleName });
        toast({ title: "Style Updated", description: "The style has been updated successfully." });
      } else {
        await stylesApi.create({ name: styleName, isActive: 1, isDefault: stylesList.length === 0 ? 1 : 0, sortOrder: stylesList.length });
        toast({ title: "Style Added", description: "The new style has been added successfully." });
      }
      await fetchStyles();
      setIsAddStyleOpen(false);
      setEditingStyle(null);
      setStyleName("");
    } catch (error: any) {
      toast({ title: "Error", description: error.message || "Failed to save style", variant: "destructive" });
    } finally {
      setSavingStyle(false);
    }
  };

  const handleDeleteStyle = async (id: string) => {
    try {
      await stylesApi.delete(id);
      toast({ title: "Style Deleted", description: "The style has been deleted successfully." });
      await fetchStyles();
    } catch (error: any) {
      toast({ title: "Error", description: error.message || "Failed to delete style", variant: "destructive" });
    }
  };

  const handleSetDefaultStyle = async (id: string) => {
    try {
      await stylesApi.setDefault(id);
      toast({ title: "Default Style Set", description: "The default style has been updated." });
      await fetchStyles();
    } catch (error: any) {
      toast({ title: "Error", description: error.message || "Failed to set default style", variant: "destructive" });
    }
  };

  const handleSaveBeltSystem = async () => {
    if (!beltSystemName.trim() || !selectedStyleId) {
      toast({ title: "Error", description: "Please enter a belt system name", variant: "destructive" });
      return;
    }
    setSavingBeltSystem(true);
    try {
      if (editingBeltSystem) {
        await beltSystemsApi.update(editingBeltSystem.id, { name: beltSystemName });
        toast({ title: "Belt System Updated", description: "The belt system has been updated successfully." });
      } else {
        await beltSystemsApi.create({ 
          name: beltSystemName, 
          styleId: selectedStyleId, 
          isActive: 1, 
          isDefaultForStyle: beltSystemsList.length === 0 ? 1 : 0 
        });
        toast({ title: "Belt System Added", description: "The new belt system has been added successfully." });
      }
      await fetchBeltSystems(selectedStyleId);
      setIsAddBeltSystemOpen(false);
      setEditingBeltSystem(null);
      setBeltSystemName("");
    } catch (error: any) {
      toast({ title: "Error", description: error.message || "Failed to save belt system", variant: "destructive" });
    } finally {
      setSavingBeltSystem(false);
    }
  };

  const handleDeleteBeltSystem = async (id: string) => {
    try {
      await beltSystemsApi.delete(id);
      toast({ title: "Belt System Deleted", description: "The belt system has been deleted successfully." });
      if (selectedStyleId) {
        await fetchBeltSystems(selectedStyleId);
      }
    } catch (error: any) {
      toast({ title: "Error", description: error.message || "Failed to delete belt system", variant: "destructive" });
    }
  };

  const handleSetDefaultBeltSystem = async (beltSystemId: string) => {
    if (!selectedStyleId) return;
    try {
      await beltSystemsApi.setDefault(beltSystemId, selectedStyleId);
      toast({ title: "Default Belt System Set", description: "The default belt system has been updated." });
      await fetchBeltSystems(selectedStyleId);
    } catch (error: any) {
      toast({ title: "Error", description: error.message || "Failed to set default belt system", variant: "destructive" });
    }
  };

  const fetchBeltRanksForSystem = async (beltSystemId: string) => {
    setLoadingBeltRanksForSystem(true);
    try {
      const data = await beltSystemsApi.getBeltRanks(beltSystemId);
      setBeltRanksForSystem(data);
    } catch (error) {
      toast({ title: "Error", description: "Failed to fetch belt ranks", variant: "destructive" });
      setBeltRanksForSystem([]);
    } finally {
      setLoadingBeltRanksForSystem(false);
    }
  };

  const handleManageBelts = (system: BeltSystem) => {
    setSelectedBeltSystemForBelts(system);
    fetchBeltRanksForSystem(system.id);
  };

  const handleSaveBeltRank = async () => {
    if (!beltRankName.trim() || !selectedBeltSystemForBelts) {
      toast({ title: "Error", description: "Please enter a belt name", variant: "destructive" });
      return;
    }
    setSavingBeltRank(true);
    try {
      if (editingBeltRank) {
        await beltSystemsApi.updateBeltRank(selectedBeltSystemForBelts.id, editingBeltRank.id, {
          name: beltRankName,
          color: beltRankColor,
          secondaryColor: beltRankSecondaryColor,
          stripe: beltRankStripe,
          stripeCount: beltRankStripeCount,
        });
        toast({ title: "Belt Updated", description: "The belt has been updated successfully." });
      } else {
        await beltSystemsApi.createBeltRank(selectedBeltSystemForBelts.id, {
          name: beltRankName,
          color: beltRankColor,
          secondaryColor: beltRankSecondaryColor,
          sortOrder: beltRanksForSystem.length,
          stripe: beltRankStripe,
          stripeCount: beltRankStripeCount,
        } as any);
        toast({ title: "Belt Added", description: "The new belt has been added successfully." });
      }
      setIsAddBeltRankOpen(false);
      setEditingBeltRank(null);
      setBeltRankName("");
      setBeltRankColor("#FFFFFF");
      setBeltRankSecondaryColor(null);
      setBeltRankStripe(null);
      setBeltRankStripeCount(0);
      await fetchBeltRanksForSystem(selectedBeltSystemForBelts.id);
    } catch (error: any) {
      toast({ title: "Error", description: error.message || "Failed to save belt", variant: "destructive" });
    } finally {
      setSavingBeltRank(false);
    }
  };

  const handleDeleteBeltRank = async (id: string) => {
    if (!selectedBeltSystemForBelts) return;
    try {
      await beltSystemsApi.deleteBeltRank(selectedBeltSystemForBelts.id, id);
      toast({ title: "Belt Deleted", description: "The belt has been deleted successfully." });
      await fetchBeltRanksForSystem(selectedBeltSystemForBelts.id);
    } catch (error: any) {
      toast({ title: "Error", description: error.message || "Failed to delete belt", variant: "destructive" });
    }
  };

  const handleBeltRankDragEnd = async (event: any) => {
    const { active, over } = event;
    if (!over || active.id === over.id || !selectedBeltSystemForBelts) return;

    const oldIndex = beltRanksForSystem.findIndex(b => b.id === active.id);
    const newIndex = beltRanksForSystem.findIndex(b => b.id === over.id);

    const newOrder = [...beltRanksForSystem];
    const [removed] = newOrder.splice(oldIndex, 1);
    newOrder.splice(newIndex, 0, removed);
    setBeltRanksForSystem(newOrder);

    try {
      await beltSystemsApi.reorderBeltRanks(selectedBeltSystemForBelts.id, newOrder.map(b => b.id));
    } catch (error) {
      toast({ title: "Error", description: "Failed to reorder belts", variant: "destructive" });
      fetchBeltRanksForSystem(selectedBeltSystemForBelts.id);
    }
  };

  const resetRequirementForm = () => {
    setReqBeltRankId("");
    setReqAttendanceCount(0);
    setReqWorkshopCount(0);
    setReqAttendanceWindow(0);
    setReqWorkshopWindow(0);
    setReqThreshold(80);
    setEditingRequirement(null);
  };

  const openAddRequirement = () => {
    resetRequirementForm();
    setIsAddRequirementOpen(true);
  };

  const openEditRequirement = (req: BeltRequirement) => {
    setEditingRequirement(req);
    setReqBeltRankId(req.beltRankId);
    setReqAttendanceCount(req.requiredAttendanceCount);
    setReqWorkshopCount(req.requiredWorkshopCount);
    setReqAttendanceWindow(req.attendanceWindowDays);
    setReqWorkshopWindow(req.workshopWindowDays);
    setReqThreshold(req.nearlyReadyThreshold);
    setIsAddRequirementOpen(true);
  };

  const saveRequirement = async () => {
    if (!reqBeltRankId) return;
    setSavingRequirement(true);
    try {
      if (editingRequirement) {
        const updated = await beltRequirementsApi.update(editingRequirement.id, {
          requiredAttendanceCount: reqAttendanceCount,
          requiredWorkshopCount: reqWorkshopCount,
          attendanceWindowDays: reqAttendanceWindow,
          workshopWindowDays: reqWorkshopWindow,
          nearlyReadyThreshold: reqThreshold,
        });
        setBeltRequirements(prev => prev.map(r => r.id === updated.id ? updated : r));
        toast({ title: "Updated", description: "Belt requirement updated" });
      } else {
        const created = await beltRequirementsApi.create({
          beltRankId: reqBeltRankId,
          requiredAttendanceCount: reqAttendanceCount,
          requiredWorkshopCount: reqWorkshopCount,
          attendanceWindowDays: reqAttendanceWindow,
          workshopWindowDays: reqWorkshopWindow,
          nearlyReadyThreshold: reqThreshold,
        });
        setBeltRequirements(prev => [...prev, created]);
        toast({ title: "Created", description: "Belt requirement created" });
      }
      setIsAddRequirementOpen(false);
      resetRequirementForm();
    } catch (error) {
      toast({ title: "Error", description: "Failed to save belt requirement", variant: "destructive" });
    } finally {
      setSavingRequirement(false);
    }
  };

  const deleteRequirement = async (id: string) => {
    try {
      await beltRequirementsApi.delete(id);
      setBeltRequirements(prev => prev.filter(r => r.id !== id));
      toast({ title: "Deleted", description: "Belt requirement deleted" });
    } catch (error) {
      toast({ title: "Error", description: "Failed to delete requirement", variant: "destructive" });
    }
  };

  // Load notification settings
  useEffect(() => {
    const loadNotificationSettings = async () => {
      try {
        const response = await fetch('/api/integration-settings/notifications');
        if (response.ok) {
          const data = await response.json();
          if (data && data.metadata) {
            const settings = JSON.parse(data.metadata);
            setNewStudentNotification(settings.newStudentNotification ?? true);
            setAttendanceAlerts(settings.attendanceAlerts ?? false);
          }
        }
      } catch (error) {
        console.error('Failed to load notification settings:', error);
      } finally {
        setLoadingNotifications(false);
      }
    };
    loadNotificationSettings();
  }, []);

  const saveNotificationSettings = async () => {
    setSavingNotifications(true);
    try {
      const response = await fetch('/api/integration-settings/notifications', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider: 'notifications',
          metadata: JSON.stringify({
            newStudentNotification,
            attendanceAlerts,
          }),
          isEnabled: 1,
          isConfigured: 1,
        }),
      });
      if (response.ok) {
        toast({
          title: "Settings Saved",
          description: "Notification preferences have been updated.",
        });
      } else {
        throw new Error('Failed to save');
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to save notification settings.",
        variant: "destructive",
      });
    } finally {
      setSavingNotifications(false);
    }
  };

  const saveExternalLink = async () => {
    if (!linkName || !linkUrl) {
      toast({ title: "Error", description: "Please fill in both name and URL", variant: "destructive" });
      return;
    }
    setSavingLink(true);
    try {
      const method = editingLink ? 'PATCH' : 'POST';
      const url = editingLink ? `/api/external-links/${editingLink.id}` : '/api/external-links';
      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: linkName, url: linkUrl }),
      });
      if (response.ok) {
        await refreshExternalLinks();
        setIsAddLinkOpen(false);
        setEditingLink(null);
        setLinkName("");
        setLinkUrl("");
        toast({ title: "Success", description: editingLink ? "Link updated" : "Link added" });
      }
    } catch (error) {
      toast({ title: "Error", description: "Failed to save link", variant: "destructive" });
    } finally {
      setSavingLink(false);
    }
  };

  const deleteExternalLink = async (id: string) => {
    try {
      const response = await fetch(`/api/external-links/${id}`, { method: 'DELETE' });
      if (response.ok) {
        await refreshExternalLinks();
        toast({ title: "Deleted", description: "Link removed from sidebar" });
      }
    } catch (error) {
      toast({ title: "Error", description: "Failed to delete link", variant: "destructive" });
    }
  };

  const openEditLink = (link: { id: string; name: string; url: string }) => {
    setEditingLink(link);
    setLinkName(link.name);
    setLinkUrl(link.url);
    setIsAddLinkOpen(true);
  };

  useEffect(() => {
    fetchIntegrations();
    fetchSchoolProfile();
    fetchLocale();
    fetchAwardData();
    fetchTaskStripes();
    fetchProgrammes();
    fetchPaymentLinks();
    fetchStarLevels();
    fetchStarRewards();
  }, []);

  // Award Functions
  const fetchAwardData = async () => {
    setLoadingAwards(true);
    try {
      const [types, settings] = await Promise.all([
        awardTypesApi.getAll(),
        awardSettingsApi.get(),
      ]);
      setAwardTypes(types);
      setAwardSettings(settings);
    } catch (error) {
      console.error('Failed to fetch award data:', error);
    } finally {
      setLoadingAwards(false);
    }
  };

  const saveAwardType = async () => {
    if (!awardName.trim()) {
      toast({ title: "Error", description: "Please enter an award name", variant: "destructive" });
      return;
    }
    setSavingAward(true);
    try {
      if (editingAward) {
        const updated = await awardTypesApi.update(editingAward.id, { name: awardName, pointValue: awardPoints });
        setAwardTypes(prev => prev.map(a => a.id === updated.id ? updated : a));
        toast({ title: "Success", description: "Award type updated" });
      } else {
        const created = await awardTypesApi.create({ name: awardName, pointValue: awardPoints, isActive: 1 });
        setAwardTypes(prev => [...prev, created]);
        toast({ title: "Success", description: "Award type created" });
      }
      setIsAddAwardOpen(false);
      setEditingAward(null);
      setAwardName("");
      setAwardPoints(1);
    } catch (error) {
      toast({ title: "Error", description: "Failed to save award type", variant: "destructive" });
    } finally {
      setSavingAward(false);
    }
  };

  const deleteAwardType = async (id: string) => {
    try {
      await awardTypesApi.delete(id);
      setAwardTypes(prev => prev.filter(a => a.id !== id));
      toast({ title: "Deleted", description: "Award type removed" });
    } catch (error) {
      toast({ title: "Error", description: "Failed to delete award type", variant: "destructive" });
    }
  };

  const toggleAwardActive = async (award: AwardType) => {
    try {
      const updated = await awardTypesApi.update(award.id, { isActive: award.isActive === 1 ? 0 : 1 });
      setAwardTypes(prev => prev.map(a => a.id === updated.id ? updated : a));
    } catch (error) {
      toast({ title: "Error", description: "Failed to update award", variant: "destructive" });
    }
  };

  const openEditAward = (award: AwardType) => {
    setEditingAward(award);
    setAwardName(award.name);
    setAwardPoints(award.pointValue);
    setIsAddAwardOpen(true);
  };

  // Task Stripe Functions
  const fetchTaskStripes = async () => {
    setLoadingTaskStripes(true);
    try {
      const response = await fetch('/api/task-stripe-types');
      if (response.ok) {
        const data = await response.json();
        setTaskStripeTypes(data);
      }
    } catch (error) {
      console.error('Failed to fetch task stripes:', error);
    } finally {
      setLoadingTaskStripes(false);
    }
  };

  const saveTaskStripe = async () => {
    if (!taskStripeName.trim()) {
      toast({ title: "Error", description: "Please enter a stripe name", variant: "destructive" });
      return;
    }
    setSavingTaskStripe(true);
    try {
      if (editingTaskStripe) {
        const response = await fetch(`/api/task-stripe-types/${editingTaskStripe.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: taskStripeName,
            colour: taskStripeColour,
            category: taskStripeCategory,
            description: taskStripeDescription || null,
          }),
        });
        if (response.ok) {
          const updated = await response.json();
          setTaskStripeTypes(prev => prev.map(s => s.id === updated.id ? updated : s));
          toast({ title: "Success", description: "Task stripe updated" });
        }
      } else {
        const response = await fetch('/api/task-stripe-types', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: taskStripeName,
            colour: taskStripeColour,
            category: taskStripeCategory,
            description: taskStripeDescription || null,
          }),
        });
        if (response.ok) {
          const created = await response.json();
          setTaskStripeTypes(prev => [...prev, created]);
          toast({ title: "Success", description: "Task stripe created" });
        }
      }
      setIsAddTaskStripeOpen(false);
      setEditingTaskStripe(null);
      setTaskStripeName("");
      setTaskStripeColour("#3B82F6");
      setTaskStripeCategory('physical');
      setTaskStripeDescription("");
    } catch (error) {
      toast({ title: "Error", description: "Failed to save task stripe", variant: "destructive" });
    } finally {
      setSavingTaskStripe(false);
    }
  };

  const deleteTaskStripe = async (id: string) => {
    try {
      const response = await fetch(`/api/task-stripe-types/${id}`, { method: 'DELETE' });
      if (response.ok) {
        setTaskStripeTypes(prev => prev.filter(s => s.id !== id));
        toast({ title: "Deleted", description: "Task stripe removed" });
      }
    } catch (error) {
      toast({ title: "Error", description: "Failed to delete task stripe", variant: "destructive" });
    }
  };

  const openEditTaskStripe = (stripe: TaskStripeType) => {
    setEditingTaskStripe(stripe);
    setTaskStripeName(stripe.name);
    setTaskStripeColour(stripe.colour);
    setTaskStripeCategory(stripe.category);
    setTaskStripeDescription(stripe.description || "");
    setIsAddTaskStripeOpen(true);
  };

  // Programme Functions
  const fetchProgrammes = async () => {
    setLoadingProgrammes(true);
    try {
      const progs = await programmesApi.getAll();
      setProgrammesList(progs);
    } catch (error) {
      console.error("Failed to fetch programmes:", error);
      toast({ title: "Error", description: "Failed to load programmes", variant: "destructive" });
    } finally {
      setLoadingProgrammes(false);
    }
  };

  const saveProgramme = async () => {
    if (!programmeName || !programmeAmount) {
      toast({ title: "Error", description: "Name and amount are required", variant: "destructive" });
      return;
    }
    const parsedAmount = parseFloat(programmeAmount);
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      toast({ title: "Error", description: "Amount must be a positive number", variant: "destructive" });
      return;
    }
    setSavingProgramme(true);
    try {
      const amountInPence = Math.round(parsedAmount * 100);
      if (editingProgramme) {
        const updated = await programmesApi.update(editingProgramme.id, {
          name: programmeName,
          description: programmeDescription || null,
          billingType: programmeBillingType,
          amount: amountInPence,
          currency: programmeCurrency,
        });
        setProgrammesList(prev => prev.map(p => p.id === updated.id ? updated : p));
        toast({ title: "Updated", description: "Programme updated successfully" });
      } else {
        const created = await programmesApi.create({
          name: programmeName,
          description: programmeDescription || null,
          billingType: programmeBillingType,
          amount: amountInPence,
          currency: programmeCurrency,
          isActive: 1,
        });
        setProgrammesList(prev => [...prev, created]);
        toast({ title: "Created", description: "Programme created successfully" });
      }
      resetProgrammeForm();
    } catch (error) {
      toast({ title: "Error", description: "Failed to save programme", variant: "destructive" });
    } finally {
      setSavingProgramme(false);
    }
  };

  const deleteProgramme = async (id: string) => {
    try {
      await programmesApi.delete(id);
      setProgrammesList(prev => prev.filter(p => p.id !== id));
      toast({ title: "Deleted", description: "Programme removed" });
    } catch (error) {
      toast({ title: "Error", description: "Failed to delete programme", variant: "destructive" });
    }
  };

  const openEditProgramme = (programme: Programme) => {
    setEditingProgramme(programme);
    setProgrammeName(programme.name);
    setProgrammeDescription(programme.description || "");
    setProgrammeBillingType(programme.billingType);
    setProgrammeAmount((programme.amount / 100).toFixed(2));
    setProgrammeCurrency(programme.currency);
    setIsAddProgrammeOpen(true);
  };

  const resetProgrammeForm = () => {
    setEditingProgramme(null);
    setProgrammeName("");
    setProgrammeDescription("");
    setProgrammeBillingType("monthly");
    setProgrammeAmount("");
    setProgrammeCurrency("GBP");
    setIsAddProgrammeOpen(false);
  };

  const formatBillingType = (type: string) => {
    const types: Record<string, string> = {
      monthly: "Monthly",
      weekly: "Weekly",
      annual: "Annual",
      one_time: "One-time",
    };
    return types[type] || type;
  };

  const formatAmount = (amount: number, currency: string) => {
    const symbols: Record<string, string> = { GBP: "£", USD: "$", EUR: "€" };
    return `${symbols[currency] || currency}${(amount / 100).toFixed(2)}`;
  };

  // Payment Link Functions
  const fetchPaymentLinks = async () => {
    setLoadingPaymentLinks(true);
    try {
      const links = await paymentLinksApi.getAll();
      setPaymentLinksList(links);
    } catch (error) {
      console.error("Failed to fetch payment links:", error);
      toast({ title: "Error", description: "Failed to load payment links", variant: "destructive" });
    } finally {
      setLoadingPaymentLinks(false);
    }
  };

  const savePaymentLink = async () => {
    if (!paymentLinkName || !paymentLinkUrl) {
      toast({ title: "Error", description: "Name and URL are required", variant: "destructive" });
      return;
    }
    setSavingPaymentLink(true);
    try {
      const programmeIdValue = paymentLinkProgrammeId === "none" || !paymentLinkProgrammeId ? null : paymentLinkProgrammeId;
      if (editingPaymentLink) {
        const updated = await paymentLinksApi.update(editingPaymentLink.id, {
          name: paymentLinkName,
          url: paymentLinkUrl,
          description: paymentLinkDescription || null,
          programmeId: programmeIdValue,
        });
        setPaymentLinksList(prev => prev.map(l => l.id === updated.id ? updated : l));
        toast({ title: "Updated", description: "Payment link updated successfully" });
      } else {
        const created = await paymentLinksApi.create({
          name: paymentLinkName,
          url: paymentLinkUrl,
          description: paymentLinkDescription || null,
          programmeId: programmeIdValue,
          isActive: 1,
        });
        setPaymentLinksList(prev => [...prev, created]);
        toast({ title: "Created", description: "Payment link created successfully" });
      }
      resetPaymentLinkForm();
    } catch (error) {
      toast({ title: "Error", description: "Failed to save payment link", variant: "destructive" });
    } finally {
      setSavingPaymentLink(false);
    }
  };

  const deletePaymentLink = async (id: string) => {
    try {
      await paymentLinksApi.delete(id);
      setPaymentLinksList(prev => prev.filter(l => l.id !== id));
      toast({ title: "Deleted", description: "Payment link removed" });
    } catch (error) {
      toast({ title: "Error", description: "Failed to delete payment link", variant: "destructive" });
    }
  };

  const openEditPaymentLink = (link: PaymentLink) => {
    setEditingPaymentLink(link);
    setPaymentLinkName(link.name);
    setPaymentLinkUrl(link.url);
    setPaymentLinkDescription(link.description || "");
    setPaymentLinkProgrammeId(link.programmeId || "none");
    setIsAddPaymentLinkOpen(true);
  };

  const resetPaymentLinkForm = () => {
    setEditingPaymentLink(null);
    setPaymentLinkName("");
    setPaymentLinkUrl("");
    setPaymentLinkDescription("");
    setPaymentLinkProgrammeId("none");
    setIsAddPaymentLinkOpen(false);
  };

  const saveAwardSettings = async () => {
    setSavingAwardSettings(true);
    try {
      const updated = await awardSettingsApi.update(awardSettings);
      setAwardSettings(updated);
      toast({ title: "Success", description: "Award settings saved" });
    } catch (error) {
      toast({ title: "Error", description: "Failed to save settings", variant: "destructive" });
    } finally {
      setSavingAwardSettings(false);
    }
  };

  // Star Levels Functions
  const fetchStarLevels = async () => {
    setLoadingStarLevels(true);
    try {
      const levels = await starLevelsApi.getAll();
      setStarLevels(levels);
    } catch (error) {
      console.error('Failed to fetch star levels:', error);
    } finally {
      setLoadingStarLevels(false);
    }
  };

  const updateStarLevel = (index: number, field: keyof StarLevel, value: number | string) => {
    setStarLevels(prev => prev.map((level, i) => 
      i === index ? { ...level, [field]: value } : level
    ));
  };

  const saveStarLevels = async () => {
    setSavingStarLevels(true);
    try {
      const levelsToSave = starLevels.map(({ level, minPoints, color, label }) => ({
        level,
        minPoints,
        color,
        label,
      }));
      const updated = await starLevelsApi.update(levelsToSave);
      setStarLevels(updated);
      toast({ title: "Success", description: "Star levels saved" });
    } catch (error) {
      toast({ title: "Error", description: "Failed to save star levels", variant: "destructive" });
    } finally {
      setSavingStarLevels(false);
    }
  };

  // Star Rewards Functions
  const fetchStarRewards = async () => {
    setLoadingStarRewards(true);
    try {
      const rewards = await starRewardsApi.getAll();
      setStarRewards(rewards);
    } catch (error) {
      console.error('Failed to fetch star rewards:', error);
    } finally {
      setLoadingStarRewards(false);
    }
  };

  const openEditStarReward = (reward: StarReward) => {
    setEditingStarReward(reward);
    setStarRewardName(reward.name);
    setStarRewardDescription(reward.description || "");
    setStarRewardLevelId(reward.starLevelId);
    setIsAddStarRewardOpen(true);
  };

  const saveStarReward = async () => {
    if (!starRewardName || !starRewardLevelId) {
      toast({ title: "Error", description: "Please provide a name and select a star level", variant: "destructive" });
      return;
    }
    setSavingStarReward(true);
    try {
      if (editingStarReward) {
        await starRewardsApi.update(editingStarReward.id, {
          name: starRewardName,
          description: starRewardDescription || null,
          starLevelId: starRewardLevelId,
        });
      } else {
        await starRewardsApi.create({
          name: starRewardName,
          description: starRewardDescription || null,
          starLevelId: starRewardLevelId,
        });
      }
      await fetchStarRewards();
      setIsAddStarRewardOpen(false);
      setEditingStarReward(null);
      setStarRewardName("");
      setStarRewardDescription("");
      setStarRewardLevelId("");
      toast({ title: "Success", description: editingStarReward ? "Reward updated" : "Reward created" });
    } catch (error) {
      toast({ title: "Error", description: "Failed to save reward", variant: "destructive" });
    } finally {
      setSavingStarReward(false);
    }
  };

  const deleteStarReward = async (id: string) => {
    try {
      await starRewardsApi.delete(id);
      await fetchStarRewards();
      toast({ title: "Deleted", description: "Reward removed" });
    } catch (error) {
      toast({ title: "Error", description: "Failed to delete reward", variant: "destructive" });
    }
  };

  const fetchSchoolProfile = async () => {
    try {
      const response = await fetch('/api/school-profile');
      if (response.ok) {
        const data = await response.json();
        setSchoolName(data.schoolName || "");
        setContactEmail(data.contactEmail || "");
        setPhoneNumber(data.phoneNumber || "");
        setAddress(data.address || "");
        setCurrency(data.currency || "USD");
      }
    } catch (error) {
      console.error('Failed to fetch school profile:', error);
    }
  };

  const fetchLocale = async () => {
    try {
      const response = await fetch('/api/locale');
      if (response.ok) {
        const data = await response.json();
        const locale = data.locale || 'en';
        setLanguage(locale);
        i18n.changeLanguage(locale);
      }
    } catch (error) {
      console.error('Failed to fetch locale:', error);
    }
  };

  const saveLanguage = async (newLocale: string) => {
    setSavingLanguage(true);
    try {
      const response = await fetch('/api/locale', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ locale: newLocale }),
      });
      if (response.ok) {
        setLanguage(newLocale);
        i18n.changeLanguage(newLocale);
        toast({ title: t('settings.languageUpdated'), description: t('settings.languageUpdatedDesc') });
      } else {
        throw new Error('Failed to save language');
      }
    } catch (error) {
      toast({ title: t('common.error'), description: t('settings.languageUpdateFailed'), variant: "destructive" });
    } finally {
      setSavingLanguage(false);
    }
  };

  const saveSchoolProfile = async () => {
    setSavingProfile(true);
    try {
      const response = await fetch('/api/school-profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ schoolName, contactEmail, phoneNumber, address, currency }),
      });
      
      if (response.ok) {
        await refreshSchoolProfile();
        toast({
          title: "Settings Saved",
          description: "School profile has been updated successfully.",
        });
      } else {
        const errorData = await response.json().catch(() => ({}));
        console.error('Save failed:', response.status, errorData);
        throw new Error(errorData?.error || errorData?.message || `Server returned ${response.status}`);
      }
    } catch (error: any) {
      console.error('Save error:', error);
      toast({
        title: "Error",
        description: error?.message || "Failed to update school profile",
        variant: "destructive",
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const fetchIntegrations = async () => {
    try {
      const response = await fetch('/api/integrations');
      if (response.ok) {
        const data = await response.json();
        setIntegrations(data);
      }
    } catch (error) {
      console.error('Failed to fetch integrations:', error);
    } finally {
      setLoadingIntegrations(false);
    }
  };

  const getIntegrationByProvider = (provider: string): IntegrationSetting | undefined => {
    return integrations.find(i => i.provider === provider);
  };

  const saveIntegration = async (provider: string, apiKey: string, secretKey?: string, metadata?: string) => {
    setSavingProvider(provider);
    try {
      const response = await fetch('/api/integrations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider,
          apiKey,
          secretKey: secretKey || null,
          isEnabled: true,
          isConfigured: true,
          metadata: metadata || null,
        }),
      });
      
      if (response.ok) {
        await fetchIntegrations();
        toast({
          title: "Integration Saved",
          description: `${provider.charAt(0).toUpperCase() + provider.slice(1)} credentials have been saved securely.`,
        });
      } else {
        throw new Error('Failed to save');
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to save integration settings.",
        variant: "destructive",
      });
    } finally {
      setSavingProvider(null);
    }
  };

  const testIntegration = async (provider: string) => {
    setTestingProvider(provider);
    try {
      const response = await fetch(`/api/integrations/${provider}/test`, {
        method: 'POST',
      });
      
      const data = await response.json();
      
      if (data.success) {
        await fetchIntegrations();
        toast({
          title: "Connection Successful",
          description: `${provider.charAt(0).toUpperCase() + provider.slice(1)} connection verified.`,
        });
      } else {
        throw new Error(data.error || 'Test failed');
      }
    } catch (error) {
      toast({
        title: "Connection Failed",
        description: "Could not verify the connection. Please check your credentials.",
        variant: "destructive",
      });
    } finally {
      setTestingProvider(null);
    }
  };

  const toggleIntegration = async (provider: string) => {
    try {
      const response = await fetch(`/api/integrations/${provider}/toggle`, {
        method: 'PATCH',
      });
      
      if (response.ok) {
        await fetchIntegrations();
        toast({
          title: "Integration Updated",
          description: `${provider.charAt(0).toUpperCase() + provider.slice(1)} has been toggled.`,
        });
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to toggle integration.",
        variant: "destructive",
      });
    }
  };

  const disconnectIntegration = async (provider: string) => {
    try {
      const response = await fetch(`/api/integrations/${provider}`, {
        method: 'DELETE',
      });
      
      if (response.ok) {
        await fetchIntegrations();
        toast({
          title: "Integration Disconnected",
          description: `${provider.charAt(0).toUpperCase() + provider.slice(1)} has been disconnected.`,
        });
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to disconnect integration.",
        variant: "destructive",
      });
    }
  };

  const handleSave = (section: string) => {
    toast({
      title: "Settings Saved",
      description: `${section} settings have been updated successfully.`,
    });
  };

  const addBelt = async () => {
    if (!newBeltName) return;
    setLoadingBelts(true);
    try {
      const created = await beltRanksApi.create({
        name: newBeltName,
        color: newBeltColor,
        secondaryColor: newBeltSecondaryColor !== "none" ? newBeltSecondaryColor : null,
        stripe: newBeltStripe !== "none" ? newBeltStripe : null,
        stripeCount: newBeltStripeCount,
        sortOrder: belts.length,
      });
      setBelts([...belts, {
        id: created.id,
        name: created.name,
        color: created.color,
        secondaryColor: created.secondaryColor || undefined,
        stripe: created.stripe || undefined,
        stripeCount: created.stripeCount || 0,
      }]);
      setNewBeltName("");
      setNewBeltColor("white");
      setNewBeltSecondaryColor("none");
      setNewBeltStripe("none");
      setNewBeltStripeCount(0);
      setIsAddBeltOpen(false);
      await refreshBeltRanks();
      toast({
        title: "Belt Added",
        description: `${newBeltName} has been added to the belt system.`,
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to add belt rank.",
        variant: "destructive",
      });
    } finally {
      setLoadingBelts(false);
    }
  };

  const deleteBelt = async (id: string) => {
    setLoadingBelts(true);
    try {
      await beltRanksApi.delete(id);
      setBelts(belts.filter(b => b.id !== id));
      await refreshBeltRanks();
      toast({
        title: "Belt Removed",
        description: "The belt rank has been removed from the system.",
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to delete belt rank.",
        variant: "destructive",
      });
    } finally {
      setLoadingBelts(false);
    }
  };

  const openEditBelt = (belt: Belt) => {
    setEditingBelt(belt);
    setNewBeltName(belt.name);
    setNewBeltColor(belt.color);
    setNewBeltSecondaryColor(belt.secondaryColor || "none");
    setNewBeltStripe(belt.stripe || "none");
    setNewBeltStripeCount(belt.stripeCount || 0);
    setIsEditBeltOpen(true);
  };

  const updateBelt = async () => {
    if (!editingBelt || !newBeltName.trim()) return;
    setLoadingBelts(true);
    try {
      const updated = await beltRanksApi.update(editingBelt.id, {
        name: newBeltName,
        color: newBeltColor,
        secondaryColor: newBeltSecondaryColor !== "none" ? newBeltSecondaryColor : null,
        stripe: newBeltStripe !== "none" ? newBeltStripe : null,
        stripeCount: newBeltStripeCount,
      });
      setBelts(belts.map(b => 
        b.id === editingBelt.id 
          ? { 
              id: updated.id,
              name: updated.name, 
              color: updated.color, 
              secondaryColor: updated.secondaryColor || undefined,
              stripe: updated.stripe || undefined,
              stripeCount: updated.stripeCount || 0
            } 
          : b
      ));
      setIsEditBeltOpen(false);
      setEditingBelt(null);
      setNewBeltName("");
      setNewBeltColor("white");
      setNewBeltSecondaryColor("none");
      setNewBeltStripe("none");
      setNewBeltStripeCount(0);
      await refreshBeltRanks();
      toast({
        title: "Belt Updated",
        description: `${newBeltName} has been updated.`,
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to update belt rank.",
        variant: "destructive",
      });
    } finally {
      setLoadingBelts(false);
    }
  };

  const addLocation = async () => {
    if (!locationFormName) return;
    try {
      await storeAddLocation({
        name: locationFormName,
        address: locationFormAddress,
        country: locationFormCountry,
        logo: locationFormLogo || undefined,
      });
      resetLocationForm();
      setIsAddLocationOpen(false);
      toast({
        title: "Location Added",
        description: `${locationFormName} has been added to your locations.`,
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to add location.",
        variant: "destructive",
      });
    }
  };

  const editLocation = (location: Location) => {
    setEditingLocation(location);
    setLocationFormName(location.name);
    setLocationFormAddress(location.address || "");
    setLocationFormCountry(location.country || "");
    setLocationFormLogo(location.logo || "");
    setLocationFormSchedule(location.schedule || []);
    setIsEditLocationOpen(true);
  };

  const updateLocation = async () => {
    if (!editingLocation || !locationFormName) return;
    
    try {
      await storeUpdateLocation({
        ...editingLocation,
        name: locationFormName,
        address: locationFormAddress,
        country: locationFormCountry,
        logo: locationFormLogo || undefined,
        schedule: locationFormSchedule,
      });
      setIsEditLocationOpen(false);
      resetLocationForm();
      toast({
        title: "Location Updated",
        description: `${locationFormName} details have been updated.`,
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to update location.",
        variant: "destructive",
      });
    }
  };

  const handleDeleteClick = (id: string, name: string) => {
    setDeleteConfirm({ id, name });
  };

  const confirmDeleteLocation = async () => {
    if (!deleteConfirm) return;
    try {
      await storeDeleteLocation(deleteConfirm.id);
      toast({
        title: "Location Removed",
        description: `${deleteConfirm.name} has been removed from the system.`,
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to delete location.",
        variant: "destructive",
      });
    } finally {
      setDeleteConfirm(null);
    }
  };

  const resetLocationForm = () => {
    setLocationFormName("");
    setLocationFormAddress("");
    setLocationFormCountry("");
    setLocationFormLogo("");
    setLocationFormSchedule([]);
    setEditingLocation(null);
    setScheduleDay("Monday");
    setScheduleTime("");
    setScheduleActivity("");
  };

  const addScheduleItem = () => {
    if (!scheduleTime || !scheduleActivity) return;
    const newItem: LocationSchedule = {
      day: scheduleDay,
      time: scheduleTime,
      activity: scheduleActivity
    };
    setLocationFormSchedule([...locationFormSchedule, newItem]);
    setScheduleTime("");
    setScheduleActivity("");
  };

  const removeScheduleItem = (index: number) => {
    const newSchedule = [...locationFormSchedule];
    newSchedule.splice(index, 1);
    setLocationFormSchedule(newSchedule);
  };

  const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

  return (
    <Layout>
      <div className="mb-6">
        <h1 className="text-2xl sm:text-3xl font-display font-bold uppercase tracking-tight">Settings</h1>
        <p className="text-muted-foreground">Configure your application preferences</p>
      </div>

      <Tabs defaultValue="general" className="w-full max-w-4xl">
        <TabsList className="mb-6 w-full h-auto flex-wrap sm:flex-nowrap overflow-x-auto">
          <TabsTrigger value="general" className="flex-shrink-0">General</TabsTrigger>
          <TabsTrigger value="programmes" data-testid="tab-programmes" className="flex-shrink-0">Programmes</TabsTrigger>
          <TabsTrigger value="integrations" data-testid="tab-integrations" className="flex-shrink-0">Integrations</TabsTrigger>
          <TabsTrigger value="locations" className="flex-shrink-0">Locations</TabsTrigger>
          <TabsTrigger value="links" className="flex-shrink-0">Links</TabsTrigger>
          <TabsTrigger value="belts" className="flex-shrink-0">Belts</TabsTrigger>
          <TabsTrigger value="styles" className="flex-shrink-0" data-testid="tab-styles">Styles</TabsTrigger>
          <TabsTrigger value="awards" className="flex-shrink-0">Awards</TabsTrigger>
          <TabsTrigger value="task-stripes" className="flex-shrink-0" data-testid="tab-task-stripes">Task Stripes</TabsTrigger>
          <TabsTrigger value="notifications" className="flex-shrink-0">Alerts</TabsTrigger>
          <TabsTrigger value="security" className="flex-shrink-0">Security</TabsTrigger>
        </TabsList>

        <TabsContent value="general">
          <Card>
            <CardHeader>
              <CardTitle>School Profile</CardTitle>
              <CardDescription>Update your main dojo information.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-2">
                <Label htmlFor="school-name">School Name</Label>
                <Input 
                  id="school-name" 
                  data-testid="input-school-name"
                  value={schoolName}
                  onChange={(e) => setSchoolName(e.target.value)}
                  placeholder="Enter your school name"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="email">Contact Email</Label>
                <Input 
                  id="email" 
                  data-testid="input-contact-email"
                  type="email"
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  placeholder="contact@example.com"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="phone">Phone Number</Label>
                <Input 
                  id="phone" 
                  data-testid="input-phone-number"
                  type="tel"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  placeholder="+1 (555) 123-4567"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="address">Address</Label>
                <Input 
                  id="address" 
                  data-testid="input-address"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="123 Main St, City, State, ZIP"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="currency">Default Currency</Label>
                <Select value={currency} onValueChange={setCurrency}>
                  <SelectTrigger id="currency" data-testid="select-currency">
                    <SelectValue placeholder="Select currency" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="USD">USD ($)</SelectItem>
                    <SelectItem value="EUR">EUR (€)</SelectItem>
                    <SelectItem value="GBP">GBP (£)</SelectItem>
                    <SelectItem value="JPY">JPY (¥)</SelectItem>
                    <SelectItem value="AUD">AUD ($)</SelectItem>
                    <SelectItem value="CAD">CAD ($)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
            <CardFooter className="border-t bg-muted/50 px-6 py-4">
              <Button 
                onClick={saveSchoolProfile} 
                disabled={savingProfile}
                data-testid="button-save-profile"
              >
                {savingProfile ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Saving...
                  </>
                ) : (
                  "Save Changes"
                )}
              </Button>
            </CardFooter>
          </Card>

          <Card className="mt-6">
            <CardHeader>
              <CardTitle>{t('settings.language')}</CardTitle>
              <CardDescription>{t('settings.languageDescription')}</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid gap-2">
                <Label htmlFor="language">{t('settings.language')}</Label>
                <Select 
                  value={language} 
                  onValueChange={(value) => saveLanguage(value)}
                  disabled={savingLanguage}
                >
                  <SelectTrigger id="language" data-testid="select-language">
                    <SelectValue placeholder="Select language" />
                  </SelectTrigger>
                  <SelectContent>
                    {SUPPORTED_LANGUAGES.map((lang) => (
                      <SelectItem key={lang.code} value={lang.code}>
                        {lang.nativeName} ({lang.name})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="programmes">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CreditCard className="w-5 h-5" />
                Programmes & Courses
              </CardTitle>
              <CardDescription>
                Create programmes with monthly fees that can be linked to GoCardless for automatic billing.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {loadingProgrammes ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
                </div>
              ) : programmesList.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <p>No programmes created yet. Add your first programme to get started.</p>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead>Billing</TableHead>
                      <TableHead>Amount</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {programmesList.map((programme) => (
                      <TableRow key={programme.id}>
                        <TableCell>
                          <div>
                            <p className="font-medium">{programme.name}</p>
                            {programme.description && (
                              <p className="text-xs text-muted-foreground">{programme.description}</p>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">{formatBillingType(programme.billingType)}</Badge>
                        </TableCell>
                        <TableCell className="font-mono">
                          {formatAmount(programme.amount, programme.currency)}
                        </TableCell>
                        <TableCell>
                          <Badge variant={programme.isActive === 1 ? "default" : "secondary"}>
                            {programme.isActive === 1 ? "Active" : "Inactive"}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => openEditProgramme(programme)}
                            data-testid={`button-edit-programme-${programme.id}`}
                          >
                            <Edit className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => deleteProgramme(programme.id)}
                            data-testid={`button-delete-programme-${programme.id}`}
                          >
                            <Trash2 className="w-4 h-4 text-destructive" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
            <CardFooter className="border-t bg-muted/50 px-6 py-4">
              <Dialog open={isAddProgrammeOpen} onOpenChange={(open) => {
                if (!open) resetProgrammeForm();
                setIsAddProgrammeOpen(open);
              }}>
                <DialogTrigger asChild>
                  <Button data-testid="button-add-programme">
                    <Plus className="w-4 h-4 mr-2" />
                    Add Programme
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>{editingProgramme ? "Edit Programme" : "Add New Programme"}</DialogTitle>
                    <DialogDescription>
                      Create a programme with fees that can be automatically billed through GoCardless.
                    </DialogDescription>
                  </DialogHeader>
                  <div className="grid gap-4 py-4">
                    <div className="grid gap-2">
                      <Label htmlFor="programme-name">Programme Name</Label>
                      <Input
                        id="programme-name"
                        value={programmeName}
                        onChange={(e) => setProgrammeName(e.target.value)}
                        placeholder="e.g., Kids Karate Monthly"
                        data-testid="input-programme-name"
                      />
                    </div>
                    <div className="grid gap-2">
                      <Label htmlFor="programme-description">Description (optional)</Label>
                      <Input
                        id="programme-description"
                        value={programmeDescription}
                        onChange={(e) => setProgrammeDescription(e.target.value)}
                        placeholder="e.g., Includes 2 classes per week"
                        data-testid="input-programme-description"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="grid gap-2">
                        <Label htmlFor="programme-amount">Amount</Label>
                        <Input
                          id="programme-amount"
                          type="number"
                          step="0.01"
                          value={programmeAmount}
                          onChange={(e) => setProgrammeAmount(e.target.value)}
                          placeholder="50.00"
                          data-testid="input-programme-amount"
                        />
                      </div>
                      <div className="grid gap-2">
                        <Label htmlFor="programme-currency">Currency</Label>
                        <Select value={programmeCurrency} onValueChange={setProgrammeCurrency}>
                          <SelectTrigger id="programme-currency" data-testid="select-programme-currency">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="GBP">GBP (£)</SelectItem>
                            <SelectItem value="USD">USD ($)</SelectItem>
                            <SelectItem value="EUR">EUR (€)</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                    <div className="grid gap-2">
                      <Label htmlFor="programme-billing">Billing Type</Label>
                      <Select value={programmeBillingType} onValueChange={setProgrammeBillingType}>
                        <SelectTrigger id="programme-billing" data-testid="select-programme-billing">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="monthly">Monthly</SelectItem>
                          <SelectItem value="weekly">Weekly</SelectItem>
                          <SelectItem value="annual">Annual</SelectItem>
                          <SelectItem value="one_time">One-time</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <DialogFooter>
                    <Button variant="outline" onClick={resetProgrammeForm}>Cancel</Button>
                    <Button onClick={saveProgramme} disabled={savingProgramme} data-testid="button-save-programme">
                      {savingProgramme ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          Saving...
                        </>
                      ) : (
                        editingProgramme ? "Update" : "Create"
                      )}
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </CardFooter>
          </Card>

          <Card className="mt-6">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ExternalLink className="w-5 h-5" />
                Payment Links
              </CardTitle>
              <CardDescription>
                Create payment links that can be assigned to students for recurring billing.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {loadingPaymentLinks ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
                </div>
              ) : paymentLinksList.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <p>No payment links created yet. Add your first payment link to get started.</p>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead>URL</TableHead>
                      <TableHead>Programme</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {paymentLinksList.map((link) => {
                      const linkedProgramme = programmesList.find(p => p.id === link.programmeId);
                      return (
                        <TableRow key={link.id}>
                          <TableCell>
                            <div>
                              <p className="font-medium">{link.name}</p>
                              {link.description && (
                                <p className="text-xs text-muted-foreground">{link.description}</p>
                              )}
                            </div>
                          </TableCell>
                          <TableCell>
                            <a 
                              href={link.url} 
                              target="_blank" 
                              rel="noopener noreferrer"
                              className="text-sm text-blue-600 hover:underline truncate max-w-[200px] block"
                            >
                              {link.url.length > 40 ? link.url.substring(0, 40) + "..." : link.url}
                            </a>
                          </TableCell>
                          <TableCell>
                            {linkedProgramme ? (
                              <Badge variant="outline">{linkedProgramme.name}</Badge>
                            ) : (
                              <span className="text-muted-foreground text-xs">Any programme</span>
                            )}
                          </TableCell>
                          <TableCell>
                            <Badge variant={link.isActive === 1 ? "default" : "secondary"}>
                              {link.isActive === 1 ? "Active" : "Inactive"}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => openEditPaymentLink(link)}
                              data-testid={`button-edit-payment-link-${link.id}`}
                            >
                              <Edit className="w-4 h-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => deletePaymentLink(link.id)}
                              data-testid={`button-delete-payment-link-${link.id}`}
                            >
                              <Trash2 className="w-4 h-4 text-destructive" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              )}
            </CardContent>
            <CardFooter className="border-t bg-muted/50 px-6 py-4">
              <Dialog open={isAddPaymentLinkOpen} onOpenChange={(open) => {
                if (!open) resetPaymentLinkForm();
                setIsAddPaymentLinkOpen(open);
              }}>
                <DialogTrigger asChild>
                  <Button data-testid="button-add-payment-link">
                    <Plus className="w-4 h-4 mr-2" />
                    Add Payment Link
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>{editingPaymentLink ? "Edit Payment Link" : "Add New Payment Link"}</DialogTitle>
                    <DialogDescription>
                      Create a payment link that can be assigned to students for billing.
                    </DialogDescription>
                  </DialogHeader>
                  <div className="grid gap-4 py-4">
                    <div className="grid gap-2">
                      <Label htmlFor="payment-link-name">Link Name</Label>
                      <Input
                        id="payment-link-name"
                        value={paymentLinkName}
                        onChange={(e) => setPaymentLinkName(e.target.value)}
                        placeholder="e.g., Kids Karate Monthly Payment"
                        data-testid="input-payment-link-name"
                      />
                    </div>
                    <div className="grid gap-2">
                      <Label htmlFor="payment-link-url">Payment URL</Label>
                      <Input
                        id="payment-link-url"
                        value={paymentLinkUrl}
                        onChange={(e) => setPaymentLinkUrl(e.target.value)}
                        placeholder="https://pay.gocardless.com/..."
                        data-testid="input-payment-link-url"
                      />
                    </div>
                    <div className="grid gap-2">
                      <Label htmlFor="payment-link-description">Description (optional)</Label>
                      <Input
                        id="payment-link-description"
                        value={paymentLinkDescription}
                        onChange={(e) => setPaymentLinkDescription(e.target.value)}
                        placeholder="Optional notes about this link"
                        data-testid="input-payment-link-description"
                      />
                    </div>
                    <div className="grid gap-2">
                      <Label htmlFor="payment-link-programme">Link to Programme (optional)</Label>
                      <Select value={paymentLinkProgrammeId} onValueChange={setPaymentLinkProgrammeId}>
                        <SelectTrigger id="payment-link-programme" data-testid="select-payment-link-programme">
                          <SelectValue placeholder="Any programme" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">Any programme</SelectItem>
                          {programmesList.map((p) => (
                            <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <DialogFooter>
                    <Button variant="outline" onClick={resetPaymentLinkForm}>Cancel</Button>
                    <Button onClick={savePaymentLink} disabled={savingPaymentLink} data-testid="button-save-payment-link">
                      {savingPaymentLink ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          Saving...
                        </>
                      ) : (
                        editingPaymentLink ? "Update" : "Create"
                      )}
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </CardFooter>
          </Card>
        </TabsContent>

        <TabsContent value="integrations">
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <CreditCard className="w-5 h-5" />
                  Payment & CRM Integrations
                </CardTitle>
                <CardDescription>
                  Connect your payment processors and CRM systems to enable billing, direct debits, and student management automation.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  <h4 className="text-sm font-medium text-muted-foreground">Connected Integrations</h4>
                  {loadingIntegrations ? (
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Loading...
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {integrations.filter(i => i.isConfigured && i.isEnabled).length > 0 ? (
                        integrations.filter(i => i.isConfigured && i.isEnabled).map((integration) => (
                          <Badge key={integration.id} variant="default" className="flex items-center gap-1.5 px-3 py-1.5">
                            <CheckCircle2 className="w-3 h-3" />
                            <span className="capitalize">{integration.provider}</span>
                          </Badge>
                        ))
                      ) : (
                        <p className="text-sm text-muted-foreground">No integrations connected yet. Configure one below to get started.</p>
                      )}
                    </div>
                  )}
                  {!loadingIntegrations && integrations.filter(i => i.isConfigured && !i.isEnabled).length > 0 && (
                    <div className="pt-2 border-t">
                      <h4 className="text-sm font-medium text-muted-foreground mb-2">Configured but Disabled</h4>
                      <div className="flex flex-wrap gap-2">
                        {integrations.filter(i => i.isConfigured && !i.isEnabled).map((integration) => (
                          <Badge key={integration.id} variant="secondary" className="flex items-center gap-1.5 px-3 py-1.5">
                            <AlertCircle className="w-3 h-3" />
                            <span className="capitalize">{integration.provider}</span>
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>

            {loadingIntegrations ? (
              <Card>
                <CardContent className="py-12 flex items-center justify-center">
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <Loader2 className="w-5 h-5 animate-spin" />
                    <span>Loading integrations...</span>
                  </div>
                </CardContent>
              </Card>
            ) : (
              <>
            {/* Stripe Integration */}
            <Card data-testid="card-integration-stripe">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-[#635BFF] rounded-lg flex items-center justify-center">
                      <CreditCard className="w-5 h-5 text-white" />
                    </div>
                    <div>
                      <CardTitle className="text-lg">Stripe</CardTitle>
                      <CardDescription>Accept card payments and recurring subscriptions</CardDescription>
                    </div>
                  </div>
                  {getIntegrationByProvider('stripe')?.isConfigured && (
                    <div className="flex items-center gap-2">
                      <Switch
                        checked={getIntegrationByProvider('stripe')?.isEnabled || false}
                        onCheckedChange={() => toggleIntegration('stripe')}
                        data-testid="switch-stripe-enabled"
                      />
                      <Badge variant={getIntegrationByProvider('stripe')?.isEnabled ? "default" : "secondary"}>
                        {getIntegrationByProvider('stripe')?.isEnabled ? "Active" : "Disabled"}
                      </Badge>
                    </div>
                  )}
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {getIntegrationByProvider('stripe')?.isConfigured ? (
                  <div className="space-y-4">
                    <div className="flex items-center gap-2 text-sm text-green-600">
                      <CheckCircle2 className="w-4 h-4" />
                      Connected {getIntegrationByProvider('stripe')?.apiKey && getIntegrationByProvider('stripe')!.apiKey!.length > 4 ? `- API Key ending in ${getIntegrationByProvider('stripe')!.apiKey!.slice(-4)}` : ''}
                    </div>
                    {getIntegrationByProvider('stripe')?.lastTestedAt && (
                      <p className="text-xs text-muted-foreground">
                        Last tested: {new Date(getIntegrationByProvider('stripe')!.lastTestedAt!).toLocaleString()}
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="grid gap-2">
                      <Label htmlFor="stripe-api">Publishable Key</Label>
                      <div className="relative">
                        <Input
                          id="stripe-api"
                          type={showSecrets['stripe-api'] ? "text" : "password"}
                          placeholder="pk_live_..."
                          value={stripeApiKey}
                          onChange={(e) => setStripeApiKey(e.target.value)}
                          data-testid="input-stripe-api-key"
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="absolute right-1 top-1 h-7 w-7"
                          onClick={() => setShowSecrets(prev => ({ ...prev, 'stripe-api': !prev['stripe-api'] }))}
                        >
                          {showSecrets['stripe-api'] ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </Button>
                      </div>
                    </div>
                    <div className="grid gap-2">
                      <Label htmlFor="stripe-secret">Secret Key</Label>
                      <div className="relative">
                        <Input
                          id="stripe-secret"
                          type={showSecrets['stripe-secret'] ? "text" : "password"}
                          placeholder="sk_live_..."
                          value={stripeSecretKey}
                          onChange={(e) => setStripeSecretKey(e.target.value)}
                          data-testid="input-stripe-secret-key"
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="absolute right-1 top-1 h-7 w-7"
                          onClick={() => setShowSecrets(prev => ({ ...prev, 'stripe-secret': !prev['stripe-secret'] }))}
                        >
                          {showSecrets['stripe-secret'] ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </Button>
                      </div>
                    </div>
                    <p className="text-xs text-muted-foreground flex items-center gap-1">
                      <ExternalLink className="w-3 h-3" />
                      <a href="https://dashboard.stripe.com/apikeys" target="_blank" rel="noopener noreferrer" className="underline">
                        Get your API keys from Stripe Dashboard
                      </a>
                    </p>
                  </div>
                )}
              </CardContent>
              <CardFooter className="border-t bg-muted/50 px-6 py-4 flex gap-2">
                {getIntegrationByProvider('stripe')?.isConfigured ? (
                  <>
                    <Button
                      variant="outline"
                      onClick={() => testIntegration('stripe')}
                      disabled={testingProvider === 'stripe'}
                      data-testid="button-test-stripe"
                    >
                      {testingProvider === 'stripe' && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                      Test Connection
                    </Button>
                    <Button
                      variant="destructive"
                      onClick={() => disconnectIntegration('stripe')}
                      data-testid="button-disconnect-stripe"
                    >
                      Disconnect
                    </Button>
                  </>
                ) : (
                  <Button
                    onClick={() => saveIntegration('stripe', stripeApiKey, stripeSecretKey)}
                    disabled={!stripeApiKey || !stripeSecretKey || savingProvider === 'stripe'}
                    data-testid="button-save-stripe"
                  >
                    {savingProvider === 'stripe' && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                    Connect Stripe
                  </Button>
                )}
              </CardFooter>
            </Card>

            {/* GoCardless Integration */}
            <Card data-testid="card-integration-gocardless">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-[#1F3D99] rounded-lg flex items-center justify-center">
                      <Building2 className="w-5 h-5 text-white" />
                    </div>
                    <div>
                      <CardTitle className="text-lg">GoCardless</CardTitle>
                      <CardDescription>Direct Debit payments for recurring memberships</CardDescription>
                    </div>
                  </div>
                  {getIntegrationByProvider('gocardless')?.isConfigured && (
                    <div className="flex items-center gap-2">
                      <Switch
                        checked={getIntegrationByProvider('gocardless')?.isEnabled || false}
                        onCheckedChange={() => toggleIntegration('gocardless')}
                        data-testid="switch-gocardless-enabled"
                      />
                      <Badge variant={getIntegrationByProvider('gocardless')?.isEnabled ? "default" : "secondary"}>
                        {getIntegrationByProvider('gocardless')?.isEnabled ? "Active" : "Disabled"}
                      </Badge>
                    </div>
                  )}
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {getIntegrationByProvider('gocardless')?.isConfigured ? (
                  <div className="space-y-4">
                    <div className="flex items-center gap-2 text-sm text-green-600">
                      <CheckCircle2 className="w-4 h-4" />
                      Connected {getIntegrationByProvider('gocardless')?.apiKey && getIntegrationByProvider('gocardless')!.apiKey!.length > 4 ? `- Access Token ending in ${getIntegrationByProvider('gocardless')!.apiKey!.slice(-4)}` : ''}
                    </div>
                    {getIntegrationByProvider('gocardless')?.lastTestedAt && (
                      <p className="text-xs text-muted-foreground">
                        Last tested: {new Date(getIntegrationByProvider('gocardless')!.lastTestedAt!).toLocaleString()}
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="grid gap-2">
                      <Label htmlFor="gocardless-api">Access Token</Label>
                      <div className="relative">
                        <Input
                          id="gocardless-api"
                          type={showSecrets['gocardless-api'] ? "text" : "password"}
                          placeholder="live_..."
                          value={gocardlessApiKey}
                          onChange={(e) => setGocardlessApiKey(e.target.value)}
                          data-testid="input-gocardless-access-token"
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="absolute right-1 top-1 h-7 w-7"
                          onClick={() => setShowSecrets(prev => ({ ...prev, 'gocardless-api': !prev['gocardless-api'] }))}
                        >
                          {showSecrets['gocardless-api'] ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </Button>
                      </div>
                    </div>
                    <div className="grid gap-2">
                      <Label htmlFor="gocardless-secret">Webhook Secret (Optional)</Label>
                      <div className="relative">
                        <Input
                          id="gocardless-secret"
                          type={showSecrets['gocardless-secret'] ? "text" : "password"}
                          placeholder="webhook_..."
                          value={gocardlessSecretKey}
                          onChange={(e) => setGocardlessSecretKey(e.target.value)}
                          data-testid="input-gocardless-webhook-secret"
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="absolute right-1 top-1 h-7 w-7"
                          onClick={() => setShowSecrets(prev => ({ ...prev, 'gocardless-secret': !prev['gocardless-secret'] }))}
                        >
                          {showSecrets['gocardless-secret'] ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </Button>
                      </div>
                    </div>
                    <p className="text-xs text-muted-foreground flex items-center gap-1">
                      <ExternalLink className="w-3 h-3" />
                      <a href="https://manage.gocardless.com/developers" target="_blank" rel="noopener noreferrer" className="underline">
                        Get your Access Token from GoCardless Developer Settings
                      </a>
                    </p>
                  </div>
                )}
              </CardContent>
              <CardFooter className="border-t bg-muted/50 px-6 py-4 flex gap-2">
                {getIntegrationByProvider('gocardless')?.isConfigured ? (
                  <>
                    <Button
                      variant="outline"
                      onClick={() => testIntegration('gocardless')}
                      disabled={testingProvider === 'gocardless'}
                      data-testid="button-test-gocardless"
                    >
                      {testingProvider === 'gocardless' && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                      Test Connection
                    </Button>
                    <Button
                      variant="destructive"
                      onClick={() => disconnectIntegration('gocardless')}
                      data-testid="button-disconnect-gocardless"
                    >
                      Disconnect
                    </Button>
                  </>
                ) : (
                  <Button
                    onClick={() => saveIntegration('gocardless', gocardlessApiKey, gocardlessSecretKey)}
                    disabled={!gocardlessApiKey || savingProvider === 'gocardless'}
                    data-testid="button-save-gocardless"
                  >
                    {savingProvider === 'gocardless' && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                    Connect GoCardless
                  </Button>
                )}
              </CardFooter>
            </Card>

            {/* GoHighLevel Integration */}
            <Card data-testid="card-integration-gohighlevel">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-[#00D084] rounded-lg flex items-center justify-center">
                      <Users className="w-5 h-5 text-white" />
                    </div>
                    <div>
                      <CardTitle className="text-lg">GoHighLevel</CardTitle>
                      <CardDescription>CRM, marketing automation, and student communications</CardDescription>
                    </div>
                  </div>
                  {getIntegrationByProvider('gohighlevel')?.isConfigured && (
                    <div className="flex items-center gap-2">
                      <Switch
                        checked={getIntegrationByProvider('gohighlevel')?.isEnabled || false}
                        onCheckedChange={() => toggleIntegration('gohighlevel')}
                        data-testid="switch-gohighlevel-enabled"
                      />
                      <Badge variant={getIntegrationByProvider('gohighlevel')?.isEnabled ? "default" : "secondary"}>
                        {getIntegrationByProvider('gohighlevel')?.isEnabled ? "Active" : "Disabled"}
                      </Badge>
                    </div>
                  )}
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {getIntegrationByProvider('gohighlevel')?.isConfigured ? (
                  <div className="space-y-4">
                    <div className="flex items-center gap-2 text-sm text-green-600">
                      <CheckCircle2 className="w-4 h-4" />
                      Connected {getIntegrationByProvider('gohighlevel')?.apiKey && getIntegrationByProvider('gohighlevel')!.apiKey!.length > 4 ? `- API Key ending in ${getIntegrationByProvider('gohighlevel')!.apiKey!.slice(-4)}` : ''}
                    </div>
                    {getIntegrationByProvider('gohighlevel')?.lastTestedAt && (
                      <p className="text-xs text-muted-foreground">
                        Last tested: {new Date(getIntegrationByProvider('gohighlevel')!.lastTestedAt!).toLocaleString()}
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="grid gap-2">
                      <Label htmlFor="ghl-api">API Key</Label>
                      <div className="relative">
                        <Input
                          id="ghl-api"
                          type={showSecrets['ghl-api'] ? "text" : "password"}
                          placeholder="eyJ..."
                          value={gohighlevelApiKey}
                          onChange={(e) => setGohighlevelApiKey(e.target.value)}
                          data-testid="input-gohighlevel-api-key"
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="absolute right-1 top-1 h-7 w-7"
                          onClick={() => setShowSecrets(prev => ({ ...prev, 'ghl-api': !prev['ghl-api'] }))}
                        >
                          {showSecrets['ghl-api'] ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </Button>
                      </div>
                    </div>
                    <div className="grid gap-2">
                      <Label htmlFor="ghl-location">Location ID (Optional)</Label>
                      <Input
                        id="ghl-location"
                        placeholder="Your GHL Location ID"
                        value={gohighlevelLocationId}
                        onChange={(e) => setGohighlevelLocationId(e.target.value)}
                        data-testid="input-gohighlevel-location-id"
                      />
                    </div>
                    <p className="text-xs text-muted-foreground flex items-center gap-1">
                      <ExternalLink className="w-3 h-3" />
                      <a href="https://marketplace.gohighlevel.com/" target="_blank" rel="noopener noreferrer" className="underline">
                        Get your API Key from GoHighLevel Settings
                      </a>
                    </p>
                  </div>
                )}
              </CardContent>
              <CardFooter className="border-t bg-muted/50 px-6 py-4 flex gap-2">
                {getIntegrationByProvider('gohighlevel')?.isConfigured ? (
                  <>
                    <Button
                      variant="outline"
                      onClick={() => testIntegration('gohighlevel')}
                      disabled={testingProvider === 'gohighlevel'}
                      data-testid="button-test-gohighlevel"
                    >
                      {testingProvider === 'gohighlevel' && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                      Test Connection
                    </Button>
                    <Button
                      variant="destructive"
                      onClick={() => disconnectIntegration('gohighlevel')}
                      data-testid="button-disconnect-gohighlevel"
                    >
                      Disconnect
                    </Button>
                  </>
                ) : (
                  <Button
                    onClick={() => saveIntegration('gohighlevel', gohighlevelApiKey, undefined, gohighlevelLocationId ? JSON.stringify({ locationId: gohighlevelLocationId }) : undefined)}
                    disabled={!gohighlevelApiKey || savingProvider === 'gohighlevel'}
                    data-testid="button-save-gohighlevel"
                  >
                    {savingProvider === 'gohighlevel' && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                    Connect GoHighLevel
                  </Button>
                )}
              </CardFooter>
            </Card>

              </>
            )}

            {/* Security Note */}
            <Card className="border-amber-200 bg-amber-50/50">
              <CardContent className="pt-4">
                <div className="flex items-start gap-3">
                  <AlertCircle className="w-5 h-5 text-amber-600 mt-0.5" />
                  <div className="text-sm">
                    <p className="font-medium text-amber-800">Security Notice</p>
                    <p className="text-amber-700">
                      Your API keys are stored securely. Never share these credentials with anyone. 
                      For maximum security, use restricted API keys with only the permissions needed.
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="locations">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>School Locations</CardTitle>
                <CardDescription>Manage your dojo branches and training locations.</CardDescription>
              </div>
              <Dialog open={isAddLocationOpen} onOpenChange={(open) => {
                setIsAddLocationOpen(open);
                if (!open) resetLocationForm();
              }}>
                <DialogTrigger asChild>
                  <Button size="sm">
                    <Plus className="w-4 h-4 mr-2" />
                    Add Location
                  </Button>
                </DialogTrigger>
                <DialogContent className="w-[95vw] sm:max-w-[700px] max-h-[90vh] overflow-y-auto">
                  <DialogHeader>
                    <DialogTitle>Add New Location</DialogTitle>
                    <DialogDescription>Enter the details for the new school branch.</DialogDescription>
                  </DialogHeader>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 py-4">
                    <div className="space-y-4">
                      <div className="grid gap-2">
                        <Label htmlFor="loc-name">Location Name</Label>
                        <Input 
                          id="loc-name" 
                          placeholder="e.g. Downtown Dojo" 
                          value={locationFormName}
                          onChange={(e) => setLocationFormName(e.target.value)}
                        />
                      </div>
                      <div className="grid gap-2">
                        <Label htmlFor="loc-address">Address</Label>
                        <Input 
                          id="loc-address" 
                          placeholder="e.g. 123 Main St" 
                          value={locationFormAddress}
                          onChange={(e) => setLocationFormAddress(e.target.value)}
                        />
                      </div>
                      <div className="grid gap-2">
                        <Label htmlFor="loc-country">Country</Label>
                        <Input 
                          id="loc-country" 
                          placeholder="e.g. USA" 
                          value={locationFormCountry}
                          onChange={(e) => setLocationFormCountry(e.target.value)}
                        />
                      </div>
                      <div className="grid gap-2">
                        <Label htmlFor="loc-logo">Logo URL</Label>
                        <div className="flex gap-2">
                          <Input 
                            id="loc-logo" 
                            placeholder="https://..." 
                            value={locationFormLogo}
                            onChange={(e) => setLocationFormLogo(e.target.value)}
                          />
                          {locationFormLogo && (
                            <div className="h-10 w-10 rounded border overflow-hidden flex-shrink-0">
                              <img src={locationFormLogo} alt="Preview" className="h-full w-full object-cover" />
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                    
                    <div className="space-y-4 border-l pl-6">
                      <Label>Schedule & Classes</Label>
                      <div className="grid gap-2">
                        <div className="grid grid-cols-2 gap-2">
                          <Select value={scheduleDay} onValueChange={setScheduleDay}>
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {days.map(d => <SelectItem key={d} value={d}>{d}</SelectItem>)}
                            </SelectContent>
                          </Select>
                          <Input 
                            type="time" 
                            step="60"
                            value={scheduleTime}
                            onChange={(e) => setScheduleTime(e.target.value)}
                          />
                        </div>
                        <div className="flex gap-2">
                          <Input 
                            placeholder="Activity (e.g. Kids Class)" 
                            value={scheduleActivity}
                            onChange={(e) => setScheduleActivity(e.target.value)}
                          />
                          <Button size="sm" onClick={addScheduleItem} type="button">Add</Button>
                        </div>
                      </div>
                      
                      <div className="h-[200px] overflow-y-auto border rounded-md p-2 space-y-2 bg-muted/20">
                        {locationFormSchedule.length > 0 ? (
                          locationFormSchedule.map((item, idx) => (
                            <div key={idx} className="flex items-center justify-between text-sm bg-background p-2 rounded shadow-sm border">
                              <div className="grid gap-0.5">
                                <span className="font-medium">{item.activity}</span>
                                <span className="text-xs text-muted-foreground">{item.day} @ {item.time}</span>
                              </div>
                              <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => removeScheduleItem(idx)}>
                                <X className="w-3 h-3" />
                              </Button>
                            </div>
                          ))
                        ) : (
                          <div className="flex flex-col items-center justify-center h-full text-muted-foreground text-xs text-center p-4">
                            <Clock className="w-8 h-8 mb-2 opacity-20" />
                            No schedule items added yet
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                  <DialogFooter>
                    <Button variant="outline" onClick={() => setIsAddLocationOpen(false)}>Cancel</Button>
                    <Button onClick={addLocation}>Add Location</Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>

              <Dialog open={isEditLocationOpen} onOpenChange={(open) => {
                setIsEditLocationOpen(open);
                if (!open) resetLocationForm();
              }}>
                <DialogContent className="w-[95vw] sm:max-w-[700px] max-h-[90vh] overflow-y-auto">
                  <DialogHeader>
                    <DialogTitle>Edit Location</DialogTitle>
                    <DialogDescription>Update details for {editingLocation?.name}.</DialogDescription>
                  </DialogHeader>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 py-4">
                    <div className="space-y-4">
                      <div className="grid gap-2">
                        <Label htmlFor="edit-loc-name">Location Name</Label>
                        <Input 
                          id="edit-loc-name" 
                          placeholder="e.g. Downtown Dojo" 
                          value={locationFormName}
                          onChange={(e) => setLocationFormName(e.target.value)}
                        />
                      </div>
                      <div className="grid gap-2">
                        <Label htmlFor="edit-loc-address">Address</Label>
                        <Input 
                          id="edit-loc-address" 
                          placeholder="e.g. 123 Main St" 
                          value={locationFormAddress}
                          onChange={(e) => setLocationFormAddress(e.target.value)}
                        />
                      </div>
                      <div className="grid gap-2">
                        <Label htmlFor="edit-loc-country">Country</Label>
                        <Input 
                          id="edit-loc-country" 
                          placeholder="e.g. USA" 
                          value={locationFormCountry}
                          onChange={(e) => setLocationFormCountry(e.target.value)}
                        />
                      </div>
                      <div className="grid gap-2">
                        <Label htmlFor="edit-loc-logo">Logo URL</Label>
                        <div className="flex gap-2">
                          <Input 
                            id="edit-loc-logo" 
                            placeholder="https://..." 
                            value={locationFormLogo}
                            onChange={(e) => setLocationFormLogo(e.target.value)}
                          />
                          {locationFormLogo && (
                            <div className="h-10 w-10 rounded border overflow-hidden flex-shrink-0">
                              <img src={locationFormLogo} alt="Preview" className="h-full w-full object-cover" />
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="space-y-4 border-l pl-6">
                      <Label>Schedule & Classes</Label>
                      <div className="grid gap-2">
                        <div className="grid grid-cols-2 gap-2">
                          <Select value={scheduleDay} onValueChange={setScheduleDay}>
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {days.map(d => <SelectItem key={d} value={d}>{d}</SelectItem>)}
                            </SelectContent>
                          </Select>
                          <Input 
                            type="time" 
                            step="60"
                            value={scheduleTime}
                            onChange={(e) => setScheduleTime(e.target.value)}
                          />
                        </div>
                        <div className="flex gap-2">
                          <Input 
                            placeholder="Activity (e.g. Kids Class)" 
                            value={scheduleActivity}
                            onChange={(e) => setScheduleActivity(e.target.value)}
                          />
                          <Button size="sm" onClick={addScheduleItem} type="button">Add</Button>
                        </div>
                      </div>
                      
                      <div className="h-[200px] overflow-y-auto border rounded-md p-2 space-y-2 bg-muted/20">
                        {locationFormSchedule.length > 0 ? (
                          locationFormSchedule.map((item, idx) => (
                            <div key={idx} className="flex items-center justify-between text-sm bg-background p-2 rounded shadow-sm border">
                              <div className="grid gap-0.5">
                                <span className="font-medium">{item.activity}</span>
                                <span className="text-xs text-muted-foreground">{item.day} @ {item.time}</span>
                              </div>
                              <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => removeScheduleItem(idx)}>
                                <X className="w-3 h-3" />
                              </Button>
                            </div>
                          ))
                        ) : (
                          <div className="flex flex-col items-center justify-center h-full text-muted-foreground text-xs text-center p-4">
                            <Clock className="w-8 h-8 mb-2 opacity-20" />
                            No schedule items added yet
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                  <DialogFooter>
                    <Button variant="outline" onClick={() => setIsEditLocationOpen(false)}>Cancel</Button>
                    <Button onClick={updateLocation}>Update Location</Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Address</TableHead>
                    <TableHead>Schedule</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {locations.map((loc) => (
                    <TableRow key={loc.id}>
                      <TableCell className="font-medium">
                        <div className="flex items-center gap-3">
                          <Avatar className="h-9 w-9 border">
                            <AvatarImage src={loc.logo} alt={loc.name} className="object-cover" />
                            <AvatarFallback>
                              <MapPin className="w-4 h-4 text-muted-foreground" />
                            </AvatarFallback>
                          </Avatar>
                          {loc.name}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col text-sm">
                          <span>{loc.address || "-"}</span>
                          <span className="text-xs text-muted-foreground">{loc.country}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                         {loc.schedule && loc.schedule.length > 0 ? (
                           <div className="flex flex-wrap gap-1">
                             {loc.schedule.slice(0, 2).map((s, i) => (
                               <Badge key={i} variant="secondary" className="text-[10px] px-1.5 h-5">
                                 {s.day.substring(0,3)} {s.time}
                               </Badge>
                             ))}
                             {loc.schedule.length > 2 && (
                               <Badge variant="outline" className="text-[10px] px-1.5 h-5">+{loc.schedule.length - 2}</Badge>
                             )}
                           </div>
                         ) : (
                           <span className="text-muted-foreground text-xs italic">No schedule</span>
                         )}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button 
                            variant="ghost" 
                            size="icon" 
                            className="text-muted-foreground hover:text-primary"
                            onClick={() => editLocation(loc)}
                          >
                            <Edit className="w-4 h-4" />
                          </Button>
                          <Button 
                            variant="ghost" 
                            size="icon" 
                            className="text-muted-foreground hover:text-destructive"
                            onClick={() => handleDeleteClick(loc.id, loc.name)}
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="links">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>External Links</CardTitle>
                <CardDescription>Add custom links that appear in the sidebar navigation.</CardDescription>
              </div>
              <Dialog open={isAddLinkOpen} onOpenChange={(open) => {
                setIsAddLinkOpen(open);
                if (!open) {
                  setEditingLink(null);
                  setLinkName("");
                  setLinkUrl("");
                }
              }}>
                <DialogTrigger asChild>
                  <Button size="sm" data-testid="button-add-link">
                    <Plus className="w-4 h-4 mr-2" />
                    Add Link
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>{editingLink ? "Edit Link" : "Add External Link"}</DialogTitle>
                    <DialogDescription>Add a link that will appear in your sidebar navigation.</DialogDescription>
                  </DialogHeader>
                  <div className="grid gap-4 py-4">
                    <div className="grid gap-2">
                      <Label htmlFor="link-name">Link Name</Label>
                      <Input
                        id="link-name"
                        placeholder="e.g. Member Portal"
                        value={linkName}
                        onChange={(e) => setLinkName(e.target.value)}
                        data-testid="input-link-name"
                      />
                    </div>
                    <div className="grid gap-2">
                      <Label htmlFor="link-url">URL</Label>
                      <Input
                        id="link-url"
                        placeholder="https://example.com"
                        value={linkUrl}
                        onChange={(e) => setLinkUrl(e.target.value)}
                        data-testid="input-link-url"
                      />
                    </div>
                  </div>
                  <DialogFooter>
                    <Button variant="outline" onClick={() => setIsAddLinkOpen(false)}>Cancel</Button>
                    <Button onClick={saveExternalLink} disabled={savingLink} data-testid="button-save-link">
                      {savingLink && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                      {editingLink ? "Update" : "Add"} Link
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </CardHeader>
            <CardContent>
              {externalLinks.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <ExternalLink className="w-12 h-12 mx-auto mb-4 opacity-20" />
                  <p>No external links added yet</p>
                  <p className="text-sm">Add links to external sites that will appear in your sidebar</p>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead>URL</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {externalLinks.map((link) => (
                      <TableRow key={link.id} data-testid={`row-link-${link.id}`}>
                        <TableCell className="font-medium">{link.name}</TableCell>
                        <TableCell>
                          <a href={link.url} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline flex items-center gap-1">
                            {link.url}
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-2">
                            <Button
                              variant="ghost"
                              size="icon"
                              className="text-muted-foreground hover:text-primary"
                              onClick={() => openEditLink(link)}
                            >
                              <Edit className="w-4 h-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="text-muted-foreground hover:text-destructive"
                              onClick={() => deleteExternalLink(link.id)}
                            >
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="belts">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Belt Ranking System</CardTitle>
                <CardDescription>Manage available belt ranks and colors.</CardDescription>
              </div>
              <Dialog open={isAddBeltOpen} onOpenChange={setIsAddBeltOpen}>
                <DialogTrigger asChild>
                  <Button size="sm">
                    <Plus className="w-4 h-4 mr-2" />
                    Add Belt
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Add New Belt Rank</DialogTitle>
                    <DialogDescription>Define a new belt rank and its associated color.</DialogDescription>
                  </DialogHeader>
                  <div className="grid gap-4 py-4">
                    <div className="grid gap-2">
                      <Label htmlFor="belt-name">Rank Name</Label>
                      <Input 
                        id="belt-name" 
                        placeholder="e.g. Purple Belt" 
                        value={newBeltName}
                        onChange={(e) => setNewBeltName(e.target.value)}
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="grid gap-2">
                        <Label htmlFor="belt-color">Main Color (Top)</Label>
                        <Select value={newBeltColor} onValueChange={setNewBeltColor}>
                          <SelectTrigger>
                            <SelectValue placeholder="Select color" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="white">White</SelectItem>
                            <SelectItem value="yellow">Yellow</SelectItem>
                            <SelectItem value="orange">Orange</SelectItem>
                            <SelectItem value="green">Green</SelectItem>
                            <SelectItem value="blue">Blue</SelectItem>
                            <SelectItem value="purple">Purple</SelectItem>
                            <SelectItem value="brown">Brown</SelectItem>
                            <SelectItem value="red">Red</SelectItem>
                            <SelectItem value="black">Black</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="grid gap-2">
                        <Label htmlFor="belt-secondary-color">Secondary Color (Bottom)</Label>
                        <Select value={newBeltSecondaryColor} onValueChange={setNewBeltSecondaryColor}>
                          <SelectTrigger>
                            <SelectValue placeholder="Select color" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="none">None (Solid Belt)</SelectItem>
                            <SelectItem value="white">White</SelectItem>
                            <SelectItem value="yellow">Yellow</SelectItem>
                            <SelectItem value="orange">Orange</SelectItem>
                            <SelectItem value="green">Green</SelectItem>
                            <SelectItem value="blue">Blue</SelectItem>
                            <SelectItem value="purple">Purple</SelectItem>
                            <SelectItem value="brown">Brown</SelectItem>
                            <SelectItem value="red">Red</SelectItem>
                            <SelectItem value="black">Black</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="grid gap-2">
                        <Label htmlFor="belt-stripe">Center Stripe</Label>
                        <Select value={newBeltStripe} onValueChange={setNewBeltStripe}>
                          <SelectTrigger>
                            <SelectValue placeholder="Select stripe" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="none">None</SelectItem>
                            <SelectItem value="white">White</SelectItem>
                            <SelectItem value="yellow">Yellow</SelectItem>
                            <SelectItem value="orange">Orange</SelectItem>
                            <SelectItem value="green">Green</SelectItem>
                            <SelectItem value="blue">Blue</SelectItem>
                            <SelectItem value="purple">Purple</SelectItem>
                            <SelectItem value="brown">Brown</SelectItem>
                            <SelectItem value="red">Red</SelectItem>
                            <SelectItem value="black">Black</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="grid gap-2">
                        <Label htmlFor="belt-stripe-count">End Stripes</Label>
                        <Select value={newBeltStripeCount.toString()} onValueChange={(val) => setNewBeltStripeCount(parseInt(val))}>
                          <SelectTrigger>
                            <SelectValue placeholder="Select stripes" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="0">No Stripes</SelectItem>
                            <SelectItem value="1">1 Stripe</SelectItem>
                            <SelectItem value="2">2 Stripes</SelectItem>
                            <SelectItem value="3">3 Stripes</SelectItem>
                            <SelectItem value="4">4 Stripes</SelectItem>
                            <SelectItem value="5">5 Stripes</SelectItem>
                            <SelectItem value="6">6 Stripes</SelectItem>
                            <SelectItem value="7">7 Stripes</SelectItem>
                            <SelectItem value="8">8 Stripes</SelectItem>
                            <SelectItem value="9">9 Stripes</SelectItem>
                            <SelectItem value="10">10 Stripes</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  </div>
                  <DialogFooter>
                    <Button variant="outline" onClick={() => setIsAddBeltOpen(false)}>Cancel</Button>
                    <Button onClick={addBelt} disabled={!newBeltName.trim()}>Add Rank</Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>

              <Dialog open={isEditBeltOpen} onOpenChange={setIsEditBeltOpen}>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Edit Belt Rank</DialogTitle>
                    <DialogDescription>Update this belt rank's properties.</DialogDescription>
                  </DialogHeader>
                  <div className="grid gap-4 py-4">
                    <div className="grid gap-2">
                      <Label htmlFor="edit-belt-name">Rank Name</Label>
                      <Input 
                        id="edit-belt-name" 
                        placeholder="e.g. Purple Belt" 
                        value={newBeltName}
                        onChange={(e) => setNewBeltName(e.target.value)}
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="grid gap-2">
                        <Label htmlFor="edit-belt-color">Main Color (Top)</Label>
                        <Select value={newBeltColor} onValueChange={setNewBeltColor}>
                          <SelectTrigger>
                            <SelectValue placeholder="Select color" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="white">White</SelectItem>
                            <SelectItem value="yellow">Yellow</SelectItem>
                            <SelectItem value="orange">Orange</SelectItem>
                            <SelectItem value="green">Green</SelectItem>
                            <SelectItem value="blue">Blue</SelectItem>
                            <SelectItem value="purple">Purple</SelectItem>
                            <SelectItem value="brown">Brown</SelectItem>
                            <SelectItem value="red">Red</SelectItem>
                            <SelectItem value="black">Black</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="grid gap-2">
                        <Label htmlFor="edit-belt-secondary-color">Secondary Color (Bottom)</Label>
                        <Select value={newBeltSecondaryColor} onValueChange={setNewBeltSecondaryColor}>
                          <SelectTrigger>
                            <SelectValue placeholder="Select color" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="none">None (Solid Belt)</SelectItem>
                            <SelectItem value="white">White</SelectItem>
                            <SelectItem value="yellow">Yellow</SelectItem>
                            <SelectItem value="orange">Orange</SelectItem>
                            <SelectItem value="green">Green</SelectItem>
                            <SelectItem value="blue">Blue</SelectItem>
                            <SelectItem value="purple">Purple</SelectItem>
                            <SelectItem value="brown">Brown</SelectItem>
                            <SelectItem value="red">Red</SelectItem>
                            <SelectItem value="black">Black</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="grid gap-2">
                        <Label htmlFor="edit-belt-stripe">Center Stripe</Label>
                        <Select value={newBeltStripe} onValueChange={setNewBeltStripe}>
                          <SelectTrigger>
                            <SelectValue placeholder="Select stripe" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="none">None</SelectItem>
                            <SelectItem value="white">White</SelectItem>
                            <SelectItem value="yellow">Yellow</SelectItem>
                            <SelectItem value="orange">Orange</SelectItem>
                            <SelectItem value="green">Green</SelectItem>
                            <SelectItem value="blue">Blue</SelectItem>
                            <SelectItem value="purple">Purple</SelectItem>
                            <SelectItem value="brown">Brown</SelectItem>
                            <SelectItem value="red">Red</SelectItem>
                            <SelectItem value="black">Black</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="grid gap-2">
                        <Label htmlFor="edit-belt-stripe-count">End Stripes</Label>
                        <Select value={newBeltStripeCount.toString()} onValueChange={(val) => setNewBeltStripeCount(parseInt(val))}>
                          <SelectTrigger>
                            <SelectValue placeholder="Select stripes" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="0">No Stripes</SelectItem>
                            <SelectItem value="1">1 Stripe</SelectItem>
                            <SelectItem value="2">2 Stripes</SelectItem>
                            <SelectItem value="3">3 Stripes</SelectItem>
                            <SelectItem value="4">4 Stripes</SelectItem>
                            <SelectItem value="5">5 Stripes</SelectItem>
                            <SelectItem value="6">6 Stripes</SelectItem>
                            <SelectItem value="7">7 Stripes</SelectItem>
                            <SelectItem value="8">8 Stripes</SelectItem>
                            <SelectItem value="9">9 Stripes</SelectItem>
                            <SelectItem value="10">10 Stripes</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  </div>
                  <DialogFooter>
                    <Button variant="outline" onClick={() => setIsEditBeltOpen(false)}>Cancel</Button>
                    <Button onClick={updateBelt} disabled={!newBeltName.trim()}>Save Changes</Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </CardHeader>
            <CardContent>
              <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleBeltDragEnd}>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-10"></TableHead>
                      <TableHead>Rank Name</TableHead>
                      <TableHead>Color Preview</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    <SortableContext items={belts.map(b => b.id)} strategy={verticalListSortingStrategy}>
                      {belts.map((belt) => (
                        <SortableBeltRow 
                          key={belt.id} 
                          belt={belt} 
                          onEdit={openEditBelt} 
                          onDelete={deleteBelt} 
                        />
                      ))}
                    </SortableContext>
                  </TableBody>
                </Table>
              </DndContext>
            </CardContent>
          </Card>

          <Card className="mt-6">
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Belt Eligibility Requirements</CardTitle>
                <CardDescription>Configure attendance and workshop requirements for each belt level.</CardDescription>
              </div>
              <Dialog open={isAddRequirementOpen} onOpenChange={(open) => {
                setIsAddRequirementOpen(open);
                if (!open) resetRequirementForm();
              }}>
                <DialogTrigger asChild>
                  <Button size="sm" onClick={openAddRequirement} data-testid="button-add-requirement">
                    <Plus className="w-4 h-4 mr-2" />
                    Add Requirement
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>{editingRequirement ? "Edit Belt Requirement" : "Add Belt Requirement"}</DialogTitle>
                    <DialogDescription>
                      Configure the requirements for a student to be eligible to test for a belt.
                    </DialogDescription>
                  </DialogHeader>
                  <div className="grid gap-4 py-4">
                    <div className="grid gap-2">
                      <Label>Target Belt</Label>
                      <Select 
                        value={reqBeltRankId} 
                        onValueChange={setReqBeltRankId}
                        disabled={!!editingRequirement}
                      >
                        <SelectTrigger data-testid="select-requirement-belt">
                          <SelectValue placeholder="Select belt" />
                        </SelectTrigger>
                        <SelectContent>
                          {belts.filter(b => !beltRequirements.some(r => r.beltRankId === b.id) || editingRequirement?.beltRankId === b.id).map(belt => (
                            <SelectItem key={belt.id} value={belt.id}>
                              <div className="flex items-center gap-2">
                                <BeltBadge color={belt.color} className="w-6 h-2" />
                                {belt.name}
                              </div>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="grid gap-2">
                        <Label>Required Attendance</Label>
                        <Input
                          type="number"
                          min="0"
                          value={reqAttendanceCount}
                          onChange={(e) => setReqAttendanceCount(parseInt(e.target.value) || 0)}
                          data-testid="input-required-attendance"
                        />
                      </div>
                      <div className="grid gap-2">
                        <Label>Attendance Window (days)</Label>
                        <Input
                          type="number"
                          min="0"
                          value={reqAttendanceWindow}
                          onChange={(e) => setReqAttendanceWindow(parseInt(e.target.value) || 0)}
                          data-testid="input-attendance-window"
                        />
                        <p className="text-xs text-muted-foreground">0 = all time</p>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="grid gap-2">
                        <Label>Required Workshops</Label>
                        <Input
                          type="number"
                          min="0"
                          value={reqWorkshopCount}
                          onChange={(e) => setReqWorkshopCount(parseInt(e.target.value) || 0)}
                          data-testid="input-required-workshops"
                        />
                      </div>
                      <div className="grid gap-2">
                        <Label>Workshop Window (days)</Label>
                        <Input
                          type="number"
                          min="0"
                          value={reqWorkshopWindow}
                          onChange={(e) => setReqWorkshopWindow(parseInt(e.target.value) || 0)}
                          data-testid="input-workshop-window"
                        />
                        <p className="text-xs text-muted-foreground">0 = all time</p>
                      </div>
                    </div>
                    <div className="grid gap-2">
                      <Label>Nearly Ready Threshold (%)</Label>
                      <Input
                        type="number"
                        min="0"
                        max="100"
                        value={reqThreshold}
                        onChange={(e) => setReqThreshold(parseInt(e.target.value) || 80)}
                        data-testid="input-threshold"
                      />
                      <p className="text-xs text-muted-foreground">Students are "nearly ready" when they reach this percentage of requirements</p>
                    </div>
                  </div>
                  <DialogFooter>
                    <Button variant="outline" onClick={() => setIsAddRequirementOpen(false)}>Cancel</Button>
                    <Button 
                      onClick={saveRequirement} 
                      disabled={!reqBeltRankId || savingRequirement}
                      data-testid="button-save-requirement"
                    >
                      {savingRequirement && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                      {editingRequirement ? "Update" : "Create"} Requirement
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </CardHeader>
            <CardContent>
              {loadingBeltRequirements ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
                </div>
              ) : beltRequirements.length > 0 ? (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Belt</TableHead>
                      <TableHead>Required Attendance</TableHead>
                      <TableHead>Required Workshops</TableHead>
                      <TableHead>Threshold</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {beltRequirements.map((req) => {
                      const belt = belts.find(b => b.id === req.beltRankId);
                      return (
                        <TableRow key={req.id} data-testid={`row-requirement-${req.id}`}>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              {belt && <BeltBadge color={belt.color} className="w-8 h-3" />}
                              <span className="font-medium">{belt?.name || "Unknown"}</span>
                            </div>
                          </TableCell>
                          <TableCell>
                            {req.requiredAttendanceCount} classes
                            {req.attendanceWindowDays > 0 && (
                              <span className="text-muted-foreground text-xs ml-1">
                                (last {req.attendanceWindowDays} days)
                              </span>
                            )}
                          </TableCell>
                          <TableCell>
                            {req.requiredWorkshopCount} workshops
                            {req.workshopWindowDays > 0 && (
                              <span className="text-muted-foreground text-xs ml-1">
                                (last {req.workshopWindowDays} days)
                              </span>
                            )}
                          </TableCell>
                          <TableCell>{req.nearlyReadyThreshold}%</TableCell>
                          <TableCell className="text-right">
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => openEditRequirement(req)}
                              data-testid={`button-edit-requirement-${req.id}`}
                            >
                              <Edit className="w-4 h-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => deleteRequirement(req.id)}
                              data-testid={`button-delete-requirement-${req.id}`}
                            >
                              <Trash2 className="w-4 h-4 text-destructive" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              ) : (
                <div className="text-center py-8 text-muted-foreground border-2 border-dashed rounded-lg bg-muted/20">
                  <p>No belt requirements configured yet.</p>
                  <p className="text-sm mt-1">Add requirements to track student eligibility for belt testing.</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="styles">
          <div className="space-y-6">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle>Martial Arts Styles</CardTitle>
                  <CardDescription>Manage the martial arts styles taught at your school (e.g., Karate, Kickboxing, Krav Maga).</CardDescription>
                </div>
                <Dialog open={isAddStyleOpen} onOpenChange={(open) => {
                  setIsAddStyleOpen(open);
                  if (!open) {
                    setEditingStyle(null);
                    setStyleName("");
                  }
                }}>
                  <DialogTrigger asChild>
                    <Button size="sm" data-testid="button-add-style">
                      <Plus className="w-4 h-4 mr-2" />
                      Add Style
                    </Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>{editingStyle ? "Edit Style" : "Add Style"}</DialogTitle>
                      <DialogDescription>Add a martial arts style to your school.</DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-4 py-4">
                      <div className="grid gap-2">
                        <Label htmlFor="style-name">Style Name</Label>
                        <Input
                          id="style-name"
                          data-testid="input-style-name"
                          placeholder="e.g., Karate, Kickboxing, Krav Maga"
                          value={styleName}
                          onChange={(e) => setStyleName(e.target.value)}
                        />
                      </div>
                    </div>
                    <DialogFooter>
                      <Button onClick={handleSaveStyle} disabled={savingStyle} data-testid="button-save-style">
                        {savingStyle ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
                        {editingStyle ? "Update" : "Add"} Style
                      </Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>
              </CardHeader>
              <CardContent>
                {loadingStyles ? (
                  <div className="flex justify-center py-8">
                    <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
                  </div>
                ) : stylesList.length > 0 ? (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Style Name</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {stylesList.map((style) => (
                        <TableRow key={style.id} data-testid={`row-style-${style.id}`}>
                          <TableCell className="font-medium">{style.name}</TableCell>
                          <TableCell>
                            {style.isDefault === 1 && <Badge variant="outline" className="text-green-600">Default</Badge>}
                            {style.isActive === 0 && <Badge variant="secondary">Archived</Badge>}
                          </TableCell>
                          <TableCell className="text-right">
                            {style.isDefault !== 1 && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleSetDefaultStyle(style.id)}
                                data-testid={`button-set-default-style-${style.id}`}
                              >
                                Set Default
                              </Button>
                            )}
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => {
                                setEditingStyle(style);
                                setStyleName(style.name);
                                setIsAddStyleOpen(true);
                              }}
                              data-testid={`button-edit-style-${style.id}`}
                            >
                              <Edit className="w-4 h-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => handleDeleteStyle(style.id)}
                              data-testid={`button-delete-style-${style.id}`}
                            >
                              <Trash2 className="w-4 h-4 text-destructive" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                ) : (
                  <div className="text-center py-8 text-muted-foreground border-2 border-dashed rounded-lg bg-muted/20">
                    <p>No styles configured yet.</p>
                    <p className="text-sm mt-1">Add your first martial arts style to get started.</p>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle>Belt Systems</CardTitle>
                  <CardDescription>
                    {selectedStyleId ? 
                      `Manage belt systems for ${stylesList.find(s => s.id === selectedStyleId)?.name || 'selected style'}.` :
                      "Select a style above to manage its belt systems."
                    }
                  </CardDescription>
                </div>
                <div className="flex gap-2">
                  {stylesList.length > 0 && (
                    <Select value={selectedStyleId || ""} onValueChange={setSelectedStyleId}>
                      <SelectTrigger className="w-48" data-testid="select-style-filter">
                        <SelectValue placeholder="Select Style" />
                      </SelectTrigger>
                      <SelectContent>
                        {stylesList.map((style) => (
                          <SelectItem key={style.id} value={style.id}>{style.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                  <Dialog open={isAddBeltSystemOpen} onOpenChange={(open) => {
                    setIsAddBeltSystemOpen(open);
                    if (!open) {
                      setEditingBeltSystem(null);
                      setBeltSystemName("");
                    }
                  }}>
                    <DialogTrigger asChild>
                      <Button size="sm" disabled={!selectedStyleId} data-testid="button-add-belt-system">
                        <Plus className="w-4 h-4 mr-2" />
                        Add Belt System
                      </Button>
                    </DialogTrigger>
                    <DialogContent>
                      <DialogHeader>
                        <DialogTitle>{editingBeltSystem ? "Edit Belt System" : "Add Belt System"}</DialogTitle>
                        <DialogDescription>Create a belt ranking system for this style.</DialogDescription>
                      </DialogHeader>
                      <div className="grid gap-4 py-4">
                        <div className="grid gap-2">
                          <Label htmlFor="belt-system-name">Belt System Name</Label>
                          <Input
                            id="belt-system-name"
                            data-testid="input-belt-system-name"
                            placeholder="e.g., Junior Belts, Adult Belts"
                            value={beltSystemName}
                            onChange={(e) => setBeltSystemName(e.target.value)}
                          />
                        </div>
                      </div>
                      <DialogFooter>
                        <Button onClick={handleSaveBeltSystem} disabled={savingBeltSystem} data-testid="button-save-belt-system">
                          {savingBeltSystem ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
                          {editingBeltSystem ? "Update" : "Add"} Belt System
                        </Button>
                      </DialogFooter>
                    </DialogContent>
                  </Dialog>
                </div>
              </CardHeader>
              <CardContent>
                {!selectedStyleId ? (
                  <div className="text-center py-8 text-muted-foreground border-2 border-dashed rounded-lg bg-muted/20">
                    <p>Select a style to manage its belt systems.</p>
                  </div>
                ) : loadingBeltSystems ? (
                  <div className="flex justify-center py-8">
                    <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
                  </div>
                ) : beltSystemsList.length > 0 ? (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Belt System Name</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {beltSystemsList.map((system) => (
                        <TableRow key={system.id} data-testid={`row-belt-system-${system.id}`}>
                          <TableCell className="font-medium">{system.name}</TableCell>
                          <TableCell>
                            {system.isDefaultForStyle === 1 && <Badge variant="outline" className="text-green-600">Default</Badge>}
                            {system.isActive === 0 && <Badge variant="secondary">Archived</Badge>}
                          </TableCell>
                          <TableCell className="text-right">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleManageBelts(system)}
                              className={selectedBeltSystemForBelts?.id === system.id ? "bg-primary text-primary-foreground" : ""}
                              data-testid={`button-manage-belts-${system.id}`}
                            >
                              Manage Belts
                            </Button>
                            {system.isDefaultForStyle !== 1 && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleSetDefaultBeltSystem(system.id)}
                                data-testid={`button-set-default-belt-system-${system.id}`}
                              >
                                Set Default
                              </Button>
                            )}
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => {
                                setEditingBeltSystem(system);
                                setBeltSystemName(system.name);
                                setIsAddBeltSystemOpen(true);
                              }}
                              data-testid={`button-edit-belt-system-${system.id}`}
                            >
                              <Edit className="w-4 h-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => handleDeleteBeltSystem(system.id)}
                              data-testid={`button-delete-belt-system-${system.id}`}
                            >
                              <Trash2 className="w-4 h-4 text-destructive" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                ) : (
                  <div className="text-center py-8 text-muted-foreground border-2 border-dashed rounded-lg bg-muted/20">
                    <p>No belt systems configured for this style yet.</p>
                    <p className="text-sm mt-1">Add a belt system to define the ranking progression.</p>
                  </div>
                )}
              </CardContent>
            </Card>

            {selectedBeltSystemForBelts && (
              <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      Belts in "{selectedBeltSystemForBelts.name}"
                    </CardTitle>
                    <CardDescription>Manage the belt ranks in this belt system. Drag to reorder.</CardDescription>
                  </div>
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" onClick={() => setSelectedBeltSystemForBelts(null)} data-testid="button-close-belt-management">
                      Close
                    </Button>
                    <Dialog open={isAddBeltRankOpen} onOpenChange={(open) => {
                      setIsAddBeltRankOpen(open);
                      if (!open) {
                        setEditingBeltRank(null);
                        setBeltRankName("");
                        setBeltRankColor("#FFFFFF");
                        setBeltRankSecondaryColor(null);
                        setBeltRankStripe(null);
                        setBeltRankStripeCount(0);
                      }
                    }}>
                      <DialogTrigger asChild>
                        <Button size="sm" data-testid="button-add-belt-rank">
                          <Plus className="w-4 h-4 mr-2" />
                          Add Belt
                        </Button>
                      </DialogTrigger>
                      <DialogContent>
                        <DialogHeader>
                          <DialogTitle>{editingBeltRank ? "Edit Belt" : "Add Belt"}</DialogTitle>
                          <DialogDescription>Define a belt for the {selectedBeltSystemForBelts.name} system.</DialogDescription>
                        </DialogHeader>
                        <div className="grid gap-4 py-4">
                          <div className="grid gap-2">
                            <Label htmlFor="belt-rank-name">Belt Name</Label>
                            <Input
                              id="belt-rank-name"
                              data-testid="input-belt-rank-name"
                              placeholder="e.g., White Belt, Yellow Belt"
                              value={beltRankName}
                              onChange={(e) => setBeltRankName(e.target.value)}
                            />
                          </div>
                          <div className="grid gap-2">
                            <Label htmlFor="belt-rank-color">Belt Color</Label>
                            <div className="flex gap-2 items-center">
                              <input
                                type="color"
                                id="belt-rank-color"
                                data-testid="input-belt-rank-color"
                                value={beltRankColor}
                                onChange={(e) => setBeltRankColor(e.target.value)}
                                className="w-12 h-10 rounded border cursor-pointer"
                              />
                              <Input
                                value={beltRankColor}
                                onChange={(e) => setBeltRankColor(e.target.value)}
                                className="flex-1"
                                placeholder="#FFFFFF"
                              />
                            </div>
                          </div>
                          <div className="grid gap-2">
                            <Label htmlFor="belt-rank-secondary-color">Secondary Color (optional, for split belts)</Label>
                            <div className="flex gap-2 items-center">
                              <input
                                type="color"
                                id="belt-rank-secondary-color"
                                data-testid="input-belt-rank-secondary-color"
                                value={beltRankSecondaryColor || "#FFFFFF"}
                                onChange={(e) => setBeltRankSecondaryColor(e.target.value)}
                                className="w-12 h-10 rounded border cursor-pointer"
                              />
                              <Input
                                value={beltRankSecondaryColor || ""}
                                onChange={(e) => setBeltRankSecondaryColor(e.target.value || null)}
                                className="flex-1"
                                placeholder="Leave empty for solid color"
                              />
                              {beltRankSecondaryColor && (
                                <Button variant="ghost" size="sm" onClick={() => setBeltRankSecondaryColor(null)}>
                                  Clear
                                </Button>
                              )}
                            </div>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div className="grid gap-2">
                              <Label htmlFor="belt-rank-stripe">Center Stripe Colour</Label>
                              <Select value={beltRankStripe || "none"} onValueChange={(val) => setBeltRankStripe(val === "none" ? null : val)}>
                                <SelectTrigger>
                                  <SelectValue placeholder="Select stripe colour" />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="none">None</SelectItem>
                                  <SelectItem value="white">White</SelectItem>
                                  <SelectItem value="yellow">Yellow</SelectItem>
                                  <SelectItem value="orange">Orange</SelectItem>
                                  <SelectItem value="green">Green</SelectItem>
                                  <SelectItem value="blue">Blue</SelectItem>
                                  <SelectItem value="purple">Purple</SelectItem>
                                  <SelectItem value="brown">Brown</SelectItem>
                                  <SelectItem value="red">Red</SelectItem>
                                  <SelectItem value="black">Black</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>
                            <div className="grid gap-2">
                              <Label htmlFor="belt-rank-stripe-count">End Stripes</Label>
                              <Select value={beltRankStripeCount.toString()} onValueChange={(val) => setBeltRankStripeCount(parseInt(val))}>
                                <SelectTrigger>
                                  <SelectValue placeholder="Select stripes" />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="0">No Stripes</SelectItem>
                                  <SelectItem value="1">1 Stripe</SelectItem>
                                  <SelectItem value="2">2 Stripes</SelectItem>
                                  <SelectItem value="3">3 Stripes</SelectItem>
                                  <SelectItem value="4">4 Stripes</SelectItem>
                                  <SelectItem value="5">5 Stripes</SelectItem>
                                  <SelectItem value="6">6 Stripes</SelectItem>
                                  <SelectItem value="7">7 Stripes</SelectItem>
                                  <SelectItem value="8">8 Stripes</SelectItem>
                                  <SelectItem value="9">9 Stripes</SelectItem>
                                  <SelectItem value="10">10 Stripes</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 p-3 bg-muted rounded-lg">
                            <span className="text-sm text-muted-foreground">Preview:</span>
                            <BeltBadge 
                              color={beltRankColor} 
                              secondaryColor={beltRankSecondaryColor || undefined}
                              stripe={beltRankStripe || undefined}
                              stripeCount={beltRankStripeCount}
                              className="px-6 py-2"
                            />
                            <span className="text-sm font-medium">{beltRankName || "Belt Name"}</span>
                          </div>
                        </div>
                        <DialogFooter>
                          <Button onClick={handleSaveBeltRank} disabled={savingBeltRank} data-testid="button-save-belt-rank">
                            {savingBeltRank ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
                            {editingBeltRank ? "Update" : "Add"} Belt
                          </Button>
                        </DialogFooter>
                      </DialogContent>
                    </Dialog>
                  </div>
                </CardHeader>
                <CardContent>
                  {loadingBeltRanksForSystem ? (
                    <div className="flex justify-center py-8">
                      <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
                    </div>
                  ) : beltRanksForSystem.length > 0 ? (
                    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleBeltRankDragEnd}>
                      <SortableContext items={beltRanksForSystem.map(b => b.id)} strategy={verticalListSortingStrategy}>
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead className="w-8"></TableHead>
                              <TableHead>Belt</TableHead>
                              <TableHead>Name</TableHead>
                              <TableHead className="text-right">Actions</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {beltRanksForSystem.map((belt) => (
                              <SortableBeltRow
                                key={belt.id}
                                belt={{
                                  id: belt.id,
                                  name: belt.name,
                                  color: belt.color,
                                  secondaryColor: belt.secondaryColor || undefined,
                                  stripe: belt.stripe || undefined,
                                  stripeCount: belt.stripeCount || 0,
                                }}
                                onEdit={() => {
                                  setEditingBeltRank(belt);
                                  setBeltRankName(belt.name);
                                  setBeltRankColor(belt.color);
                                  setBeltRankSecondaryColor(belt.secondaryColor || null);
                                  setBeltRankStripe(belt.stripe || null);
                                  setBeltRankStripeCount(belt.stripeCount || 0);
                                  setIsAddBeltRankOpen(true);
                                }}
                                onDelete={() => handleDeleteBeltRank(belt.id)}
                              />
                            ))}
                          </TableBody>
                        </Table>
                      </SortableContext>
                    </DndContext>
                  ) : (
                    <div className="text-center py-8 text-muted-foreground border-2 border-dashed rounded-lg bg-muted/20">
                      <p>No belts configured for this belt system yet.</p>
                      <p className="text-sm mt-1">Add belts to define the ranking progression.</p>
                    </div>
                  )}
                </CardContent>
              </Card>
            )}
          </div>
        </TabsContent>

        <TabsContent value="awards">
          <div className="space-y-6">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <Award className="w-5 h-5" />
                    Award Types
                  </CardTitle>
                  <CardDescription>Define the types of awards students can earn.</CardDescription>
                </div>
                <Dialog open={isAddAwardOpen} onOpenChange={(open) => {
                  setIsAddAwardOpen(open);
                  if (!open) {
                    setEditingAward(null);
                    setAwardName("");
                    setAwardPoints(1);
                  }
                }}>
                  <DialogTrigger asChild>
                    <Button size="sm" data-testid="button-add-award">
                      <Plus className="w-4 h-4 mr-2" />
                      Add Award Type
                    </Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>{editingAward ? "Edit Award Type" : "Add Award Type"}</DialogTitle>
                      <DialogDescription>Define an award that can be given to students.</DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-4 py-4">
                      <div className="grid gap-2">
                        <Label htmlFor="award-name">Award Name</Label>
                        <Input
                          id="award-name"
                          data-testid="input-award-name"
                          placeholder="e.g. Class Participation"
                          value={awardName}
                          onChange={(e) => setAwardName(e.target.value)}
                        />
                      </div>
                      <div className="grid gap-2">
                        <Label htmlFor="award-points">Point Value</Label>
                        <Input
                          id="award-points"
                          data-testid="input-award-points"
                          type="number"
                          min={1}
                          value={awardPoints}
                          onChange={(e) => setAwardPoints(parseInt(e.target.value) || 1)}
                        />
                      </div>
                    </div>
                    <DialogFooter>
                      <Button variant="outline" onClick={() => setIsAddAwardOpen(false)}>Cancel</Button>
                      <Button onClick={saveAwardType} disabled={savingAward} data-testid="button-save-award">
                        {savingAward ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                        {editingAward ? "Update" : "Add"} Award
                      </Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>
              </CardHeader>
              <CardContent>
                {loadingAwards ? (
                  <div className="flex justify-center py-8">
                    <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
                  </div>
                ) : awardTypes.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <Star className="w-12 h-12 mx-auto mb-2 opacity-50" />
                    <p>No award types configured yet.</p>
                    <p className="text-sm">Add your first award type to start recognizing students.</p>
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Award Name</TableHead>
                        <TableHead>Points</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {awardTypes.map((award) => (
                        <TableRow key={award.id} data-testid={`row-award-${award.id}`}>
                          <TableCell className="font-medium">{award.name}</TableCell>
                          <TableCell>
                            <Badge variant="secondary">{award.pointValue} pts</Badge>
                          </TableCell>
                          <TableCell>
                            <Switch
                              checked={award.isActive === 1}
                              onCheckedChange={() => toggleAwardActive(award)}
                              data-testid={`switch-award-active-${award.id}`}
                            />
                          </TableCell>
                          <TableCell className="text-right">
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => openEditAward(award)}
                              data-testid={`button-edit-award-${award.id}`}
                            >
                              <Edit className="w-4 h-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="text-destructive hover:text-destructive"
                              onClick={() => deleteAwardType(award.id)}
                              data-testid={`button-delete-award-${award.id}`}
                            >
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Award Settings</CardTitle>
                <CardDescription>Configure how points are accumulated and reset.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-2">
                  <Label htmlFor="accumulation-period">Points Accumulation Period</Label>
                  <Select
                    value={awardSettings.accumulationPeriod}
                    onValueChange={(value) => setAwardSettings(prev => ({ ...prev, accumulationPeriod: value }))}
                  >
                    <SelectTrigger data-testid="select-accumulation-period">
                      <SelectValue placeholder="Select period" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="weekly">Weekly</SelectItem>
                      <SelectItem value="monthly">Monthly</SelectItem>
                      <SelectItem value="quarterly">Quarterly</SelectItem>
                      <SelectItem value="yearly">Yearly</SelectItem>
                    </SelectContent>
                  </Select>
                  <p className="text-sm text-muted-foreground">
                    Points will be tracked and can be viewed per {awardSettings.accumulationPeriod} period.
                  </p>
                </div>
              </CardContent>
              <CardFooter className="border-t bg-muted/50 px-6 py-4">
                <Button onClick={saveAwardSettings} disabled={savingAwardSettings} data-testid="button-save-award-settings">
                  {savingAwardSettings ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                  Save Settings
                </Button>
              </CardFooter>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Star className="w-5 h-5" />
                  Star Levels
                </CardTitle>
                <CardDescription>Configure 10 achievement levels with point thresholds and colors. Students earn colored stars based on their accumulated points.</CardDescription>
              </CardHeader>
              <CardContent>
                {loadingStarLevels ? (
                  <div className="flex justify-center py-8">
                    <Loader2 className="w-6 h-6 animate-spin" />
                  </div>
                ) : (
                  <div className="space-y-3">
                    {starLevels.map((level, index) => (
                      <div key={level.id} className="flex items-center gap-4 p-3 border rounded-lg" data-testid={`star-level-${level.level}`}>
                        <div className="flex items-center justify-center w-8 h-8 rounded-full bg-muted font-bold text-sm">
                          {level.level}
                        </div>
                        <Star className="w-6 h-6" style={{ color: level.color, fill: level.color }} />
                        <div className="flex-1 grid grid-cols-3 gap-3">
                          <div>
                            <Label className="text-xs text-muted-foreground">Min Points</Label>
                            <Input
                              type="number"
                              value={level.minPoints}
                              onChange={(e) => updateStarLevel(index, 'minPoints', parseInt(e.target.value) || 0)}
                              className="h-8"
                              data-testid={`input-star-min-points-${level.level}`}
                            />
                          </div>
                          <div>
                            <Label className="text-xs text-muted-foreground">Color</Label>
                            <div className="flex gap-2">
                              <Input
                                type="color"
                                value={level.color}
                                onChange={(e) => updateStarLevel(index, 'color', e.target.value)}
                                className="h-8 w-12 p-1 cursor-pointer"
                                data-testid={`input-star-color-${level.level}`}
                              />
                              <Input
                                type="text"
                                value={level.color}
                                onChange={(e) => updateStarLevel(index, 'color', e.target.value)}
                                className="h-8 flex-1"
                                placeholder="#FFD700"
                              />
                            </div>
                          </div>
                          <div>
                            <Label className="text-xs text-muted-foreground">Label</Label>
                            <Input
                              type="text"
                              value={level.label || ""}
                              onChange={(e) => updateStarLevel(index, 'label', e.target.value)}
                              className="h-8"
                              placeholder="e.g., Gold Star"
                              data-testid={`input-star-label-${level.level}`}
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
              <CardFooter className="border-t bg-muted/50 px-6 py-4">
                <Button onClick={saveStarLevels} disabled={savingStarLevels} data-testid="button-save-star-levels">
                  {savingStarLevels ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                  Save Star Levels
                </Button>
              </CardFooter>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <Award className="w-5 h-5" />
                    Physical Rewards
                  </CardTitle>
                  <CardDescription>Define physical rewards (certificates, medals, badges) that students receive when they reach star levels.</CardDescription>
                </div>
                <Dialog open={isAddStarRewardOpen} onOpenChange={(open) => {
                  setIsAddStarRewardOpen(open);
                  if (!open) {
                    setEditingStarReward(null);
                    setStarRewardName("");
                    setStarRewardDescription("");
                    setStarRewardLevelId("");
                  }
                }}>
                  <DialogTrigger asChild>
                    <Button size="sm" data-testid="button-add-star-reward">
                      <Plus className="w-4 h-4 mr-2" />
                      Add Reward
                    </Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>{editingStarReward ? "Edit Reward" : "Add Physical Reward"}</DialogTitle>
                      <DialogDescription>Define a reward that students receive when they reach a star level.</DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-4 py-4">
                      <div className="grid gap-2">
                        <Label htmlFor="reward-level">Star Level</Label>
                        <Select value={starRewardLevelId} onValueChange={setStarRewardLevelId}>
                          <SelectTrigger data-testid="select-star-reward-level">
                            <SelectValue placeholder="Select a star level" />
                          </SelectTrigger>
                          <SelectContent>
                            {starLevels.map((level) => (
                              <SelectItem key={level.id} value={level.id}>
                                <div className="flex items-center gap-2">
                                  <Star className="w-4 h-4" style={{ color: level.color, fill: level.color }} />
                                  <span>Level {level.level}{level.label ? ` - ${level.label}` : ""}</span>
                                </div>
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="grid gap-2">
                        <Label htmlFor="reward-name">Reward Name</Label>
                        <Input
                          id="reward-name"
                          data-testid="input-star-reward-name"
                          placeholder="e.g., Bronze Medal, Achievement Certificate"
                          value={starRewardName}
                          onChange={(e) => setStarRewardName(e.target.value)}
                        />
                      </div>
                      <div className="grid gap-2">
                        <Label htmlFor="reward-description">Description (optional)</Label>
                        <Input
                          id="reward-description"
                          data-testid="input-star-reward-description"
                          placeholder="Optional description"
                          value={starRewardDescription}
                          onChange={(e) => setStarRewardDescription(e.target.value)}
                        />
                      </div>
                    </div>
                    <DialogFooter>
                      <Button variant="outline" onClick={() => setIsAddStarRewardOpen(false)}>Cancel</Button>
                      <Button onClick={saveStarReward} disabled={savingStarReward} data-testid="button-save-star-reward">
                        {savingStarReward ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                        {editingStarReward ? "Update" : "Add"} Reward
                      </Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>
              </CardHeader>
              <CardContent>
                {loadingStarRewards ? (
                  <div className="flex justify-center py-8">
                    <Loader2 className="w-6 h-6 animate-spin" />
                  </div>
                ) : starRewards.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <Award className="w-12 h-12 mx-auto mb-2 opacity-50" />
                    <p>No physical rewards configured yet.</p>
                    <p className="text-sm">Add rewards that students can earn at each star level.</p>
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Star Level</TableHead>
                        <TableHead>Reward</TableHead>
                        <TableHead>Description</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {starRewards.map((reward) => {
                        const level = starLevels.find(l => l.id === reward.starLevelId);
                        return (
                          <TableRow key={reward.id} data-testid={`row-star-reward-${reward.id}`}>
                            <TableCell>
                              <div className="flex items-center gap-2">
                                <Star className="w-4 h-4" style={{ color: level?.color, fill: level?.color }} />
                                <span>Level {level?.level || "?"}{level?.label ? ` - ${level.label}` : ""}</span>
                              </div>
                            </TableCell>
                            <TableCell className="font-medium">{reward.name}</TableCell>
                            <TableCell className="text-muted-foreground">{reward.description || "-"}</TableCell>
                            <TableCell className="text-right">
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => openEditStarReward(reward)}
                                data-testid={`button-edit-star-reward-${reward.id}`}
                              >
                                <Edit className="w-4 h-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="text-destructive"
                                onClick={() => deleteStarReward(reward.id)}
                                data-testid={`button-delete-star-reward-${reward.id}`}
                              >
                                <Trash2 className="w-4 h-4" />
                              </Button>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="task-stripes">
          <div className="space-y-6">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <Award className="w-5 h-5" />
                    Task Stripes
                  </CardTitle>
                  <CardDescription>Define stripes that students can earn for completing physical tasks or life skills tasks.</CardDescription>
                </div>
                <Dialog open={isAddTaskStripeOpen} onOpenChange={(open) => {
                  setIsAddTaskStripeOpen(open);
                  if (!open) {
                    setEditingTaskStripe(null);
                    setTaskStripeName("");
                    setTaskStripeColour("#3B82F6");
                    setTaskStripeCategory('physical');
                    setTaskStripeDescription("");
                  }
                }}>
                  <DialogTrigger asChild>
                    <Button size="sm" data-testid="button-add-task-stripe">
                      <Plus className="w-4 h-4 mr-2" />
                      Add Task Stripe
                    </Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>{editingTaskStripe ? "Edit Task Stripe" : "Add Task Stripe"}</DialogTitle>
                      <DialogDescription>Define a stripe type that can be awarded to students for completing tasks.</DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-4 py-4">
                      <div className="grid gap-2">
                        <Label htmlFor="stripe-name">Stripe Name</Label>
                        <Input
                          id="stripe-name"
                          data-testid="input-task-stripe-name"
                          placeholder="e.g. Push-ups Challenge"
                          value={taskStripeName}
                          onChange={(e) => setTaskStripeName(e.target.value)}
                        />
                      </div>
                      <div className="grid gap-2">
                        <Label htmlFor="stripe-category">Category</Label>
                        <Select value={taskStripeCategory} onValueChange={(val) => setTaskStripeCategory(val as 'physical' | 'life_skills')}>
                          <SelectTrigger data-testid="select-task-stripe-category">
                            <SelectValue placeholder="Select category" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="physical">Physical Task</SelectItem>
                            <SelectItem value="life_skills">Life Skills Task</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="grid gap-2">
                        <Label htmlFor="stripe-colour">Colour</Label>
                        <div className="flex gap-2">
                          <Input
                            id="stripe-colour"
                            type="color"
                            value={taskStripeColour}
                            onChange={(e) => setTaskStripeColour(e.target.value)}
                            className="w-16 h-10 p-1 cursor-pointer"
                            data-testid="input-task-stripe-colour"
                          />
                          <Input
                            type="text"
                            value={taskStripeColour}
                            onChange={(e) => setTaskStripeColour(e.target.value)}
                            className="flex-1"
                            placeholder="#3B82F6"
                          />
                        </div>
                      </div>
                      <div className="grid gap-2">
                        <Label htmlFor="stripe-description">Description (Optional)</Label>
                        <Input
                          id="stripe-description"
                          data-testid="input-task-stripe-description"
                          placeholder="e.g. Awarded for completing 100 push-ups"
                          value={taskStripeDescription}
                          onChange={(e) => setTaskStripeDescription(e.target.value)}
                        />
                      </div>
                    </div>
                    <DialogFooter>
                      <Button variant="outline" onClick={() => setIsAddTaskStripeOpen(false)}>Cancel</Button>
                      <Button onClick={saveTaskStripe} disabled={savingTaskStripe} data-testid="button-save-task-stripe">
                        {savingTaskStripe ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                        {editingTaskStripe ? "Update" : "Add"} Stripe
                      </Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>
              </CardHeader>
              <CardContent>
                {loadingTaskStripes ? (
                  <div className="flex justify-center py-8">
                    <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
                  </div>
                ) : taskStripeTypes.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <Award className="w-12 h-12 mx-auto mb-2 opacity-50" />
                    <p>No task stripes configured yet.</p>
                    <p className="text-sm">Add your first task stripe to start awarding students.</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div>
                      <h3 className="font-medium mb-2 flex items-center gap-2">
                        <div className="w-3 h-3 rounded-full bg-blue-500"></div>
                        Physical Task Stripes
                      </h3>
                      {taskStripeTypes.filter(s => s.category === 'physical').length === 0 ? (
                        <p className="text-sm text-muted-foreground ml-5">No physical task stripes yet.</p>
                      ) : (
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>Stripe</TableHead>
                              <TableHead>Name</TableHead>
                              <TableHead>Description</TableHead>
                              <TableHead className="text-right">Actions</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {taskStripeTypes.filter(s => s.category === 'physical').map((stripe) => (
                              <TableRow key={stripe.id} data-testid={`row-task-stripe-${stripe.id}`}>
                                <TableCell>
                                  <div className="w-8 h-3 rounded" style={{ backgroundColor: stripe.colour }}></div>
                                </TableCell>
                                <TableCell className="font-medium">{stripe.name}</TableCell>
                                <TableCell className="text-muted-foreground">{stripe.description || "-"}</TableCell>
                                <TableCell className="text-right">
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    onClick={() => openEditTaskStripe(stripe)}
                                    data-testid={`button-edit-task-stripe-${stripe.id}`}
                                  >
                                    <Edit className="w-4 h-4" />
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="text-destructive"
                                    onClick={() => deleteTaskStripe(stripe.id)}
                                    data-testid={`button-delete-task-stripe-${stripe.id}`}
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </Button>
                                </TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      )}
                    </div>

                    <Separator />

                    <div>
                      <h3 className="font-medium mb-2 flex items-center gap-2">
                        <div className="w-3 h-3 rounded-full bg-green-500"></div>
                        Life Skills Task Stripes
                      </h3>
                      {taskStripeTypes.filter(s => s.category === 'life_skills').length === 0 ? (
                        <p className="text-sm text-muted-foreground ml-5">No life skills task stripes yet.</p>
                      ) : (
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>Stripe</TableHead>
                              <TableHead>Name</TableHead>
                              <TableHead>Description</TableHead>
                              <TableHead className="text-right">Actions</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {taskStripeTypes.filter(s => s.category === 'life_skills').map((stripe) => (
                              <TableRow key={stripe.id} data-testid={`row-task-stripe-${stripe.id}`}>
                                <TableCell>
                                  <div className="w-8 h-3 rounded" style={{ backgroundColor: stripe.colour }}></div>
                                </TableCell>
                                <TableCell className="font-medium">{stripe.name}</TableCell>
                                <TableCell className="text-muted-foreground">{stripe.description || "-"}</TableCell>
                                <TableCell className="text-right">
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    onClick={() => openEditTaskStripe(stripe)}
                                    data-testid={`button-edit-task-stripe-${stripe.id}`}
                                  >
                                    <Edit className="w-4 h-4" />
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="text-destructive"
                                    onClick={() => deleteTaskStripe(stripe.id)}
                                    data-testid={`button-delete-task-stripe-${stripe.id}`}
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </Button>
                                </TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      )}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="notifications">
          <Card>
            <CardHeader>
              <CardTitle>Notifications</CardTitle>
              <CardDescription>Manage how you receive alerts.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {loadingNotifications ? (
                <div className="flex items-center justify-center py-4">
                  <Loader2 className="w-5 h-5 animate-spin" />
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between space-x-2">
                    <Label htmlFor="new-student" className="flex flex-col space-y-1">
                      <span>New Student Registration</span>
                      <span className="font-normal text-xs text-muted-foreground">Receive an email when a new student signs up.</span>
                    </Label>
                    <Switch 
                      id="new-student" 
                      checked={newStudentNotification}
                      onCheckedChange={setNewStudentNotification}
                      data-testid="switch-new-student-notification"
                    />
                  </div>
                  <Separator />
                  <div className="flex items-center justify-between space-x-2">
                    <Label htmlFor="attendance" className="flex flex-col space-y-1">
                      <span>Attendance Alerts</span>
                      <span className="font-normal text-xs text-muted-foreground">Notify when student has low attendance after missing 2 classes</span>
                    </Label>
                    <Switch 
                      id="attendance" 
                      checked={attendanceAlerts}
                      onCheckedChange={setAttendanceAlerts}
                      data-testid="switch-attendance-alerts"
                    />
                  </div>
                </>
              )}
            </CardContent>
            <CardFooter className="border-t bg-muted/50 px-6 py-4">
              <Button 
                onClick={saveNotificationSettings} 
                disabled={savingNotifications || loadingNotifications}
                data-testid="button-save-notifications"
              >
                {savingNotifications && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                Save Preferences
              </Button>
            </CardFooter>
          </Card>
        </TabsContent>

        <TabsContent value="security">
          <Card>
            <CardHeader>
              <CardTitle>Security</CardTitle>
              <CardDescription>Manage your account security.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-2">
                <Label htmlFor="current">Current Password</Label>
                <Input id="current" type="password" />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="new">New Password</Label>
                <Input id="new" type="password" />
              </div>
              <Button variant="outline" className="w-full">Enable Two-Factor Authentication</Button>
            </CardContent>
            <CardFooter className="border-t bg-muted/50 px-6 py-4">
              <Button onClick={() => handleSave("Security")}>Update Password</Button>
            </CardFooter>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Delete Location Confirmation Dialog */}
      <Dialog open={!!deleteConfirm} onOpenChange={(open) => !open && setDeleteConfirm(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Location</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete "{deleteConfirm?.name}"? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteConfirm(null)}>Cancel</Button>
            <Button variant="destructive" onClick={confirmDeleteLocation}>Delete</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Layout>
  );
}
