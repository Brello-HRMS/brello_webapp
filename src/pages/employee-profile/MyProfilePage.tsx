import React, { useMemo, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Camera, Download, Loader2, Lock, Plus, Trash2, Upload } from 'lucide-react';

import { PageHeader } from '../../components/common/PageHeader/PageHeader';
import { Button } from '../../components/common/Button/Button';
import {
  addMyEducation,
  addMyEmergencyContact,
  addMyExperience,
  deleteMyDocument,
  deleteMyEducation,
  deleteMyExperience,
  getMyProfile,
  linkMyDocuments,
  updateMyPersonalDetails,
  uploadMyPhoto,
} from '../../features/employee/api/employee';
import { uploadDocumentData, uploadDocumentUrl } from '../../api/documents';
import { useUpdatePassword } from '../../features/auth/api/useLogin';
import { showToast } from '../../features/ToastFeature/ShowToast';
import { resolveAssetUrl } from '../../utils/assetUrl';
import { validateFileUpload } from '../../utils/validation';
import {
  educationEntrySchema,
  emergencyContactSchema,
  experienceEntrySchema,
  passwordChangeSchema,
  personalDetailsSchema,
} from '../../features/employee/validation/myProfileSchemas';

import styles from './MyProfilePage.module.scss';

type ProfileTab = 'personal' | 'employment' | 'documents' | 'background' | 'security';

const TABS: { id: ProfileTab; label: string }[] = [
  { id: 'personal', label: 'Personal & Contact' },
  { id: 'employment', label: 'Employment & Compensation' },
  { id: 'documents', label: 'Documents' },
  { id: 'background', label: 'Education & Experience' },
  { id: 'security', label: 'Security' },
];

const GENDER_OPTIONS = ['MALE', 'FEMALE', 'OTHER'];
const MARITAL_OPTIONS = ['SINGLE', 'MARRIED', 'DIVORCED', 'WIDOWED'];
const BLOOD_GROUP_OPTIONS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
const RELATION_OPTIONS = ['FATHER', 'MOTHER', 'GUARDIAN', 'FRIEND', 'RELATIVE'];
const DOC_CATEGORY_OPTIONS = ['AADHAAR', 'PAN', 'OFFER_LETTER', 'OTHER'];

function getErrMsg(err: unknown, fallback: string): string {
  return (err as { message?: string })?.message || fallback;
}

function formatDateInput(value?: string | null): string {
  if (!value) return '';
  return value.slice(0, 10);
}

function formatFileSize(bytes?: number | null): string {
  if (!bytes || bytes <= 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const MyProfilePage: React.FC = () => {
  const queryClient = useQueryClient();
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const docInputRef = useRef<HTMLInputElement | null>(null);

  const [activeTab, setActiveTab] = useState<ProfileTab>('personal');
  const [editingPersonal, setEditingPersonal] = useState(false);
  const [savingPersonal, setSavingPersonal] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  // Personal form state
  const [personalForm, setPersonalForm] = useState({
    phone: '',
    dob: '',
    gender: '',
    maritalStatus: '',
    bloodGroup: '',
    presentAddress: '',
    permanentAddress: '',
  });

  // Emergency contact form state
  const [emergencyForm, setEmergencyForm] = useState({
    name: '',
    relation: 'FATHER',
    phone: '',
    email: '',
  });
  const [addingEmergency, setAddingEmergency] = useState(false);

  // Document upload state
  const [docCategory, setDocCategory] = useState('OTHER');
  const [docName, setDocName] = useState('');
  const [uploadingDoc, setUploadingDoc] = useState(false);

  // Education & experience state
  const [eduForm, setEduForm] = useState({
    schoolName: '',
    degree: '',
    fieldOfStudy: '',
    completionDate: '',
    completionYear: '',
  });
  const [addingEdu, setAddingEdu] = useState(false);

  const [expForm, setExpForm] = useState({
    company: '',
    designation: '',
    fromDate: '',
    isCurrent: false,
    description: '',
  });
  const [addingExp, setAddingExp] = useState(false);

  // Password form state
  const [passwordForm, setPasswordForm] = useState({
    old_password: '',
    new_password: '',
    confirm_password: '',
  });
  const [passwordError, setPasswordError] = useState<string | null>(null);

  const {
    data: response,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['employee', 'me', 'profile'],
    queryFn: () => getMyProfile(),
  });

  const detail = response?.data;

  const updatePasswordMutation = useUpdatePassword({
    onSuccess: () => {
      showToast('Password updated successfully', 'success');
      setPasswordForm({ old_password: '', new_password: '', confirm_password: '' });
      setPasswordError(null);
    },
    onError: (err) => {
      const msg = getErrMsg(err, 'Failed to update password');
      setPasswordError(msg);
      showToast(msg, 'error');
    },
  });

  const fullName = useMemo(() => {
    if (!detail) return '';
    return [detail.firstName, detail.middleName, detail.lastName].filter(Boolean).join(' ');
  }, [detail]);

  const initials = useMemo(() => {
    if (!detail) return 'ME';
    return `${detail.firstName?.[0] ?? ''}${detail.lastName?.[0] ?? ''}`.toUpperCase() || 'ME';
  }, [detail]);

  const refreshProfile = async () => {
    await queryClient.invalidateQueries({ queryKey: ['employee', 'me', 'profile'] });
  };

  const startEditPersonal = () => {
    if (!detail) return;
    setPersonalForm({
      phone: detail.phone ?? '',
      dob: formatDateInput(detail.profile?.dob),
      gender: detail.profile?.gender ?? '',
      maritalStatus: '',
      bloodGroup: '',
      presentAddress: detail.profile?.address ?? '',
      permanentAddress: '',
    });
    setEditingPersonal(true);
  };

  const handleSavePersonal = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = personalDetailsSchema.safeParse(personalForm);
    if (!parsed.success) {
      showToast(parsed.error.issues[0]?.message || 'Please check your personal details', 'error');
      return;
    }
    try {
      setSavingPersonal(true);
      const payload: Record<string, string> = {};
      if (parsed.data.phone) payload.phone = parsed.data.phone;
      if (parsed.data.dob) payload.dob = parsed.data.dob;
      if (parsed.data.gender) payload.gender = parsed.data.gender;
      if (parsed.data.maritalStatus) payload.maritalStatus = parsed.data.maritalStatus;
      if (parsed.data.bloodGroup) payload.bloodGroup = parsed.data.bloodGroup;
      if (parsed.data.presentAddress) payload.presentAddress = parsed.data.presentAddress;
      if (parsed.data.permanentAddress) payload.permanentAddress = parsed.data.permanentAddress;

      await updateMyPersonalDetails(payload);
      await refreshProfile();
      setEditingPersonal(false);
      showToast('Personal details updated', 'success');
    } catch (err) {
      showToast(getErrMsg(err, 'Failed to update personal details'), 'error');
    } finally {
      setSavingPersonal(false);
    }
  };

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const fileError = validateFileUpload(file, {
      maxSizeBytes: 5 * 1024 * 1024,
      allowedMimePrefixes: ['image/'],
      label: 'Profile photo',
    });
    if (fileError) {
      showToast(fileError, 'error');
      return;
    }
    try {
      setUploadingPhoto(true);
      await uploadMyPhoto(file);
      await refreshProfile();
      showToast('Profile photo updated', 'success');
    } catch (err) {
      showToast(getErrMsg(err, 'Failed to upload photo'), 'error');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleAddEmergencyContact = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = emergencyContactSchema.safeParse(emergencyForm);
    if (!parsed.success) {
      showToast(parsed.error.issues[0]?.message || 'Name and phone are required', 'error');
      return;
    }
    try {
      setAddingEmergency(true);
      await addMyEmergencyContact({
        name: parsed.data.name,
        relation: parsed.data.relation,
        phone: parsed.data.phone,
        email: parsed.data.email || undefined,
      });
      await refreshProfile();
      setEmergencyForm({ name: '', relation: 'FATHER', phone: '', email: '' });
      showToast('Emergency contact added', 'success');
    } catch (err) {
      showToast(getErrMsg(err, 'Failed to add emergency contact'), 'error');
    } finally {
      setAddingEmergency(false);
    }
  };

  const handleUploadDocument = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const fileError = validateFileUpload(file, {
      maxSizeBytes: 10 * 1024 * 1024,
      label: 'Document',
    });
    if (fileError) {
      showToast(fileError, 'error');
      return;
    }
    try {
      setUploadingDoc(true);
      const urlRes = await uploadDocumentUrl({
        folderType: 'EMPLOYEE_DOCUMENT',
        originalName: file.name,
        mimeType: file.type || 'application/octet-stream',
        size: file.size,
      });
      const documentId = urlRes.data.documentId;
      await uploadDocumentData(documentId, file);
      await linkMyDocuments({
        documents: [
          {
            name: docName.trim() || file.name,
            docId: documentId,
            category: docCategory,
          },
        ],
      });
      setDocName('');
      await refreshProfile();
      showToast('Document uploaded', 'success');
    } catch (err) {
      showToast(getErrMsg(err, 'Failed to upload document'), 'error');
    } finally {
      setUploadingDoc(false);
    }
  };

  const handleDeleteDocument = async (docId: string) => {
    try {
      await deleteMyDocument(docId);
      await refreshProfile();
      showToast('Document removed', 'success');
    } catch (err) {
      showToast(getErrMsg(err, 'Failed to remove document'), 'error');
    }
  };

  const handleAddEducation = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = educationEntrySchema.safeParse(eduForm);
    if (!parsed.success) {
      showToast(
        parsed.error.issues[0]?.message || 'School, degree, and field of study are required',
        'error',
      );
      return;
    }
    try {
      setAddingEdu(true);
      await addMyEducation({
        schoolName: parsed.data.schoolName,
        degree: parsed.data.degree,
        fieldOfStudy: parsed.data.fieldOfStudy,
        completionDate: parsed.data.completionDate || new Date().toISOString().slice(0, 10),
        completionYear: parsed.data.completionYear || String(new Date().getFullYear()),
      });
      setEduForm({
        schoolName: '',
        degree: '',
        fieldOfStudy: '',
        completionDate: '',
        completionYear: '',
      });
      await refreshProfile();
      showToast('Education added', 'success');
    } catch (err) {
      showToast(getErrMsg(err, 'Failed to add education'), 'error');
    } finally {
      setAddingEdu(false);
    }
  };

  const handleAddExperience = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = experienceEntrySchema.safeParse(expForm);
    if (!parsed.success) {
      showToast(
        parsed.error.issues[0]?.message || 'Company, designation, and start date are required',
        'error',
      );
      return;
    }
    try {
      setAddingExp(true);
      await addMyExperience({
        company: parsed.data.company,
        designation: parsed.data.designation,
        fromDate: parsed.data.fromDate,
        isCurrent: parsed.data.isCurrent,
        description: parsed.data.description || undefined,
      });
      setExpForm({
        company: '',
        designation: '',
        fromDate: '',
        isCurrent: false,
        description: '',
      });
      await refreshProfile();
      showToast('Experience added', 'success');
    } catch (err) {
      showToast(getErrMsg(err, 'Failed to add experience'), 'error');
    } finally {
      setAddingExp(false);
    }
  };

  const handlePasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError(null);
    const parsed = passwordChangeSchema.safeParse(passwordForm);
    if (!parsed.success) {
      setPasswordError(parsed.error.issues[0]?.message || 'Invalid password input.');
      return;
    }
    updatePasswordMutation.mutate({
      old_password: parsed.data.old_password,
      new_password: parsed.data.new_password,
    });
  };

  if (isLoading) {
    return (
      <div className={styles.page}>
        <PageHeader title="My Profile" subtitle="View and manage your personal information" />
        <div className={styles.stateBox}>
          <Loader2 size={24} />
          <p>Loading your profile...</p>
        </div>
      </div>
    );
  }

  if (isError || !detail) {
    return (
      <div className={styles.page}>
        <PageHeader title="My Profile" subtitle="View and manage your personal information" />
        <div className={styles.stateBox}>
          <p>Unable to load your profile right now.</p>
          <Button variant="primary" onClick={() => refetch()}>
            Retry
          </Button>
        </div>
      </div>
    );
  }

  const avatarSrc = resolveAssetUrl(detail.avatar);
  const designationTitle = detail.designation?.title || detail.profile?.designation || 'Employee';
  const departmentName = detail.department?.name || detail.profile?.department || '—';

  return (
    <div className={styles.page}>
      <PageHeader
        title="My Profile"
        subtitle="View and update your profile, documents, and security settings"
      />

      <div className={styles.headerCard}>
        <div className={styles.avatarBlock}>
          <div className={styles.avatarWrap}>
            {avatarSrc ? <img src={avatarSrc} alt={fullName} /> : <span>{initials}</span>}
          </div>
          <div className={styles.nameBlock}>
            <h2>{fullName}</h2>
            <p>
              {designationTitle} &middot; {departmentName}
            </p>
            <div className={styles.metaRow}>
              <span className={`${styles.badge} ${styles.statusBadge}`}>
                {detail.status || 'ACTIVE'}
              </span>
              {detail.profile?.employeeId && (
                <span className={styles.badge}>ID: {detail.profile.employeeId}</span>
              )}
              {detail.profile?.workModel && (
                <span className={styles.badge}>{detail.profile.workModel}</span>
              )}
            </div>
          </div>
        </div>

        <div>
          <input
            ref={photoInputRef}
            type="file"
            accept="image/*"
            style={{ display: 'none' }}
            onChange={handlePhotoChange}
          />
          <Button
            variant="outline"
            disabled={uploadingPhoto}
            onClick={() => photoInputRef.current?.click()}
          >
            <Camera size={16} />
            <span>{uploadingPhoto ? 'Uploading...' : 'Update Photo'}</span>
          </Button>
        </div>
      </div>

      <div className={styles.tabs} role="tablist">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            className={`${styles.tabBtn} ${activeTab === tab.id ? styles.tabBtnActive : ''}`}
            onClick={() => setActiveTab(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'personal' && (
        <div className={styles.sectionStack}>
          <div className={styles.card}>
            <div className={styles.cardHeader}>
              <h3>Personal Information</h3>
              {!editingPersonal && (
                <Button variant="outline" onClick={startEditPersonal}>
                  Edit Details
                </Button>
              )}
            </div>

            {editingPersonal ? (
              <form className={styles.sectionStack} onSubmit={handleSavePersonal}>
                <div className={styles.grid}>
                  <div className={styles.field}>
                    <label htmlFor="profile-phone">Phone (E.164)</label>
                    <input
                      id="profile-phone"
                      value={personalForm.phone}
                      placeholder="+919876543210"
                      onChange={(e) => setPersonalForm((p) => ({ ...p, phone: e.target.value }))}
                    />
                  </div>
                  <div className={styles.field}>
                    <label htmlFor="profile-dob">Date of Birth</label>
                    <input
                      id="profile-dob"
                      type="date"
                      value={personalForm.dob}
                      onChange={(e) => setPersonalForm((p) => ({ ...p, dob: e.target.value }))}
                    />
                  </div>
                  <div className={styles.field}>
                    <label htmlFor="profile-gender">Gender</label>
                    <select
                      id="profile-gender"
                      value={personalForm.gender}
                      onChange={(e) => setPersonalForm((p) => ({ ...p, gender: e.target.value }))}
                    >
                      <option value="">Select gender</option>
                      {GENDER_OPTIONS.map((g) => (
                        <option key={g} value={g}>
                          {g}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className={styles.field}>
                    <label htmlFor="profile-marital">Marital Status</label>
                    <select
                      id="profile-marital"
                      value={personalForm.maritalStatus}
                      onChange={(e) =>
                        setPersonalForm((p) => ({ ...p, maritalStatus: e.target.value }))
                      }
                    >
                      <option value="">Select marital status</option>
                      {MARITAL_OPTIONS.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className={styles.field}>
                    <label htmlFor="profile-blood">Blood Group</label>
                    <select
                      id="profile-blood"
                      value={personalForm.bloodGroup}
                      onChange={(e) =>
                        setPersonalForm((p) => ({ ...p, bloodGroup: e.target.value }))
                      }
                    >
                      <option value="">Select blood group</option>
                      {BLOOD_GROUP_OPTIONS.map((b) => (
                        <option key={b} value={b}>
                          {b}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className={styles.field}>
                    <label htmlFor="profile-present-address">Present Address</label>
                    <input
                      id="profile-present-address"
                      value={personalForm.presentAddress}
                      onChange={(e) =>
                        setPersonalForm((p) => ({ ...p, presentAddress: e.target.value }))
                      }
                    />
                  </div>
                  <div className={styles.field}>
                    <label htmlFor="profile-permanent-address">Permanent Address</label>
                    <input
                      id="profile-permanent-address"
                      value={personalForm.permanentAddress}
                      onChange={(e) =>
                        setPersonalForm((p) => ({ ...p, permanentAddress: e.target.value }))
                      }
                    />
                  </div>
                </div>
                <div className={styles.actions}>
                  <Button type="submit" variant="primary" disabled={savingPersonal}>
                    {savingPersonal ? 'Saving...' : 'Save Changes'}
                  </Button>
                  <Button type="button" variant="outline" onClick={() => setEditingPersonal(false)}>
                    Cancel
                  </Button>
                </div>
              </form>
            ) : (
              <div className={styles.grid}>
                <div className={styles.field}>
                  <label>Work Email</label>
                  <span className={styles.fieldValue}>{detail.email}</span>
                </div>
                <div className={styles.field}>
                  <label>Phone</label>
                  <span className={styles.fieldValue}>{detail.phone || '—'}</span>
                </div>
                <div className={styles.field}>
                  <label>Date of Birth</label>
                  <span className={styles.fieldValue}>
                    {formatDateInput(detail.profile?.dob) || '—'}
                  </span>
                </div>
                <div className={styles.field}>
                  <label>Gender</label>
                  <span className={styles.fieldValue}>{detail.profile?.gender || '—'}</span>
                </div>
                <div className={styles.field}>
                  <label>Address</label>
                  <span className={styles.fieldValue}>{detail.profile?.address || '—'}</span>
                </div>
              </div>
            )}
          </div>

          <div className={styles.card}>
            <div className={styles.cardHeader}>
              <h3>Emergency Contacts</h3>
            </div>
            {detail.emergencyContact?.length > 0 ? (
              <div className={styles.list} style={{ marginBottom: 16 }}>
                {detail.emergencyContact.map((ec) => (
                  <div key={ec.id} className={styles.listItem}>
                    <div className={styles.listMain}>
                      <strong>{ec.name}</strong>
                      <span>
                        {ec.relation || ec.relationship} &middot; {ec.phone}
                        {ec.email ? ` · ${ec.email}` : ''}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p style={{ margin: '0 0 14px', fontSize: 13, color: '#6b7280' }}>
                No emergency contacts added yet.
              </p>
            )}

            <form className={styles.grid} onSubmit={handleAddEmergencyContact}>
              <div className={styles.field}>
                <label htmlFor="ec-name">Contact Name</label>
                <input
                  id="ec-name"
                  value={emergencyForm.name}
                  placeholder="Full name"
                  onChange={(e) => setEmergencyForm((p) => ({ ...p, name: e.target.value }))}
                />
              </div>
              <div className={styles.field}>
                <label htmlFor="ec-relation">Relation</label>
                <select
                  id="ec-relation"
                  value={emergencyForm.relation}
                  onChange={(e) => setEmergencyForm((p) => ({ ...p, relation: e.target.value }))}
                >
                  {RELATION_OPTIONS.map((rel) => (
                    <option key={rel} value={rel}>
                      {rel}
                    </option>
                  ))}
                </select>
              </div>
              <div className={styles.field}>
                <label htmlFor="ec-phone">Phone</label>
                <input
                  id="ec-phone"
                  value={emergencyForm.phone}
                  placeholder="+919876543210"
                  onChange={(e) => setEmergencyForm((p) => ({ ...p, phone: e.target.value }))}
                />
              </div>
              <div className={styles.field}>
                <label htmlFor="ec-email">Email (Optional)</label>
                <input
                  id="ec-email"
                  type="email"
                  value={emergencyForm.email}
                  placeholder="contact@example.com"
                  onChange={(e) => setEmergencyForm((p) => ({ ...p, email: e.target.value }))}
                />
              </div>
              <div className={styles.actions} style={{ alignSelf: 'end' }}>
                <Button type="submit" variant="primary" disabled={addingEmergency}>
                  <Plus size={16} />
                  <span>{addingEmergency ? 'Adding...' : 'Add Contact'}</span>
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {activeTab === 'employment' && (
        <div className={styles.sectionStack}>
          <div className={styles.card}>
            <div className={styles.cardHeader}>
              <h3>Employment Details</h3>
            </div>
            <div className={styles.grid}>
              <div className={styles.field}>
                <label>Employee ID</label>
                <span className={styles.fieldValue}>{detail.profile?.employeeId || '—'}</span>
              </div>
              <div className={styles.field}>
                <label>Department</label>
                <span className={styles.fieldValue}>{departmentName}</span>
              </div>
              <div className={styles.field}>
                <label>Designation</label>
                <span className={styles.fieldValue}>{designationTitle}</span>
              </div>
              <div className={styles.field}>
                <label>Employment Type</label>
                <span className={styles.fieldValue}>{detail.profile?.employmentType || '—'}</span>
              </div>
              <div className={styles.field}>
                <label>Work Model</label>
                <span className={styles.fieldValue}>{detail.profile?.workModel || '—'}</span>
              </div>
              <div className={styles.field}>
                <label>Joining Date</label>
                <span className={styles.fieldValue}>
                  {formatDateInput(detail.profile?.joiningDate) || '—'}
                </span>
              </div>
              <div className={styles.field}>
                <label>Notice Period</label>
                <span className={styles.fieldValue}>
                  {detail.profile?.noticePeriod != null
                    ? `${detail.profile.noticePeriod} days`
                    : '—'}
                </span>
              </div>
              <div className={styles.field}>
                <label>Tax Regime</label>
                <span className={styles.fieldValue}>{detail.profile?.taxRegime || '—'}</span>
              </div>
            </div>
          </div>

          <div className={styles.card}>
            <div className={styles.cardHeader}>
              <h3>Bank &amp; Statutory Details</h3>
            </div>
            <div className={styles.grid}>
              <div className={styles.field}>
                <label>Bank Name</label>
                <span className={styles.fieldValue}>{detail.bankInfo?.bank_name || '—'}</span>
              </div>
              <div className={styles.field}>
                <label>Account Number</label>
                <span className={styles.fieldValue}>{detail.bankInfo?.account_number || '—'}</span>
              </div>
              <div className={styles.field}>
                <label>IFSC Code</label>
                <span className={styles.fieldValue}>{detail.bankInfo?.ifsc_code || '—'}</span>
              </div>
              <div className={styles.field}>
                <label>PAN</label>
                <span className={styles.fieldValue}>{detail.govInfo?.pan || '—'}</span>
              </div>
              <div className={styles.field}>
                <label>UAN</label>
                <span className={styles.fieldValue}>{detail.govInfo?.uan || '—'}</span>
              </div>
              <div className={styles.field}>
                <label>Aadhaar</label>
                <span className={styles.fieldValue}>{detail.govInfo?.aadhaar || '—'}</span>
              </div>
            </div>
          </div>

          {detail.assets?.length > 0 && (
            <div className={styles.card}>
              <div className={styles.cardHeader}>
                <h3>Assigned Assets</h3>
              </div>
              <div className={styles.list}>
                {detail.assets.map((asset) => (
                  <div key={asset.id} className={styles.listItem}>
                    <div className={styles.listMain}>
                      <strong>{asset.name}</strong>
                      <span>Status: {asset.status}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {activeTab === 'documents' && (
        <div className={styles.sectionStack}>
          <div className={styles.card}>
            <div className={styles.cardHeader}>
              <h3>Upload Document</h3>
            </div>
            <div className={styles.grid}>
              <div className={styles.field}>
                <label htmlFor="doc-name">Document Name (Optional)</label>
                <input
                  id="doc-name"
                  value={docName}
                  placeholder="e.g. Aadhaar Card"
                  onChange={(e) => setDocName(e.target.value)}
                />
              </div>
              <div className={styles.field}>
                <label htmlFor="doc-category">Category</label>
                <select
                  id="doc-category"
                  value={docCategory}
                  onChange={(e) => setDocCategory(e.target.value)}
                >
                  {DOC_CATEGORY_OPTIONS.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div className={styles.actions} style={{ alignSelf: 'end' }}>
                <input
                  ref={docInputRef}
                  type="file"
                  style={{ display: 'none' }}
                  onChange={handleUploadDocument}
                />
                <Button
                  variant="primary"
                  disabled={uploadingDoc}
                  onClick={() => docInputRef.current?.click()}
                >
                  <Upload size={16} />
                  <span>{uploadingDoc ? 'Uploading...' : 'Select File to Upload'}</span>
                </Button>
              </div>
            </div>
          </div>

          <div className={styles.card}>
            <div className={styles.cardHeader}>
              <h3>My Documents</h3>
            </div>
            {detail.documents?.length > 0 ? (
              <div className={styles.list}>
                {detail.documents.map((doc) => {
                  const fileUrl = resolveAssetUrl(doc.url);
                  return (
                    <div key={doc.id} className={styles.listItem}>
                      <div className={styles.listMain}>
                        <strong>{doc.name}</strong>
                        <span>
                          {doc.category} &middot; {formatFileSize(doc.size)}
                        </span>
                      </div>
                      <div className={styles.actions}>
                        {fileUrl && (
                          <a
                            href={fileUrl}
                            target="_blank"
                            rel="noreferrer"
                            style={{ textDecoration: 'none' }}
                          >
                            <Button variant="outline">
                              <Download size={14} />
                              <span>View</span>
                            </Button>
                          </a>
                        )}
                        <Button variant="outline" onClick={() => handleDeleteDocument(doc.id)}>
                          <Trash2 size={14} />
                          <span>Delete</span>
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p style={{ margin: 0, fontSize: 13, color: '#6b7280' }}>
                No documents uploaded yet.
              </p>
            )}
          </div>
        </div>
      )}

      {activeTab === 'background' && (
        <div className={styles.sectionStack}>
          <div className={styles.card}>
            <div className={styles.cardHeader}>
              <h3>Education</h3>
            </div>
            {detail.education?.length > 0 && (
              <div className={styles.list} style={{ marginBottom: 16 }}>
                {detail.education.map((edu) => (
                  <div key={edu.id} className={styles.listItem}>
                    <div className={styles.listMain}>
                      <strong>
                        {edu.degree} in {edu.field_of_study}
                      </strong>
                      <span>
                        {edu.school_name}
                        {edu.completion_year ? ` · Class of ${edu.completion_year}` : ''}
                      </span>
                    </div>
                    <Button
                      variant="outline"
                      onClick={async () => {
                        try {
                          await deleteMyEducation(edu.id);
                          await refreshProfile();
                          showToast('Education deleted', 'success');
                        } catch (err) {
                          showToast(getErrMsg(err, 'Failed to delete education'), 'error');
                        }
                      }}
                    >
                      <Trash2 size={14} />
                    </Button>
                  </div>
                ))}
              </div>
            )}
            <form className={styles.grid} onSubmit={handleAddEducation}>
              <div className={styles.field}>
                <label htmlFor="edu-school">Institution</label>
                <input
                  id="edu-school"
                  value={eduForm.schoolName}
                  onChange={(e) => setEduForm((p) => ({ ...p, schoolName: e.target.value }))}
                />
              </div>
              <div className={styles.field}>
                <label htmlFor="edu-degree">Degree</label>
                <input
                  id="edu-degree"
                  value={eduForm.degree}
                  onChange={(e) => setEduForm((p) => ({ ...p, degree: e.target.value }))}
                />
              </div>
              <div className={styles.field}>
                <label htmlFor="edu-field">Field of Study</label>
                <input
                  id="edu-field"
                  value={eduForm.fieldOfStudy}
                  onChange={(e) => setEduForm((p) => ({ ...p, fieldOfStudy: e.target.value }))}
                />
              </div>
              <div className={styles.field}>
                <label htmlFor="edu-year">Completion Year</label>
                <input
                  id="edu-year"
                  value={eduForm.completionYear}
                  placeholder="2022"
                  onChange={(e) => setEduForm((p) => ({ ...p, completionYear: e.target.value }))}
                />
              </div>
              <div className={styles.actions} style={{ alignSelf: 'end' }}>
                <Button type="submit" variant="primary" disabled={addingEdu}>
                  <Plus size={16} />
                  <span>{addingEdu ? 'Saving...' : 'Add Education'}</span>
                </Button>
              </div>
            </form>
          </div>

          <div className={styles.card}>
            <div className={styles.cardHeader}>
              <h3>Prior Experience</h3>
            </div>
            {detail.experience?.length > 0 && (
              <div className={styles.list} style={{ marginBottom: 16 }}>
                {detail.experience.map((exp) => (
                  <div key={exp.id} className={styles.listItem}>
                    <div className={styles.listMain}>
                      <strong>
                        {exp.designation} &middot; {exp.company}
                      </strong>
                      <span>
                        From {formatDateInput(exp.from_date)}
                        {exp.is_current
                          ? ' · Current'
                          : exp.to_date
                            ? ` to ${formatDateInput(exp.to_date)}`
                            : ''}
                      </span>
                    </div>
                    <Button
                      variant="outline"
                      onClick={async () => {
                        try {
                          await deleteMyExperience(exp.id);
                          await refreshProfile();
                          showToast('Experience deleted', 'success');
                        } catch (err) {
                          showToast(getErrMsg(err, 'Failed to delete experience'), 'error');
                        }
                      }}
                    >
                      <Trash2 size={14} />
                    </Button>
                  </div>
                ))}
              </div>
            )}
            <form className={styles.grid} onSubmit={handleAddExperience}>
              <div className={styles.field}>
                <label htmlFor="exp-company">Company</label>
                <input
                  id="exp-company"
                  value={expForm.company}
                  onChange={(e) => setExpForm((p) => ({ ...p, company: e.target.value }))}
                />
              </div>
              <div className={styles.field}>
                <label htmlFor="exp-designation">Designation</label>
                <input
                  id="exp-designation"
                  value={expForm.designation}
                  onChange={(e) => setExpForm((p) => ({ ...p, designation: e.target.value }))}
                />
              </div>
              <div className={styles.field}>
                <label htmlFor="exp-from">Start Date</label>
                <input
                  id="exp-from"
                  type="date"
                  value={expForm.fromDate}
                  onChange={(e) => setExpForm((p) => ({ ...p, fromDate: e.target.value }))}
                />
              </div>
              <div className={styles.field}>
                <label htmlFor="exp-desc">Description</label>
                <input
                  id="exp-desc"
                  value={expForm.description}
                  onChange={(e) => setExpForm((p) => ({ ...p, description: e.target.value }))}
                />
              </div>
              <div className={styles.actions} style={{ alignSelf: 'end' }}>
                <Button type="submit" variant="primary" disabled={addingExp}>
                  <Plus size={16} />
                  <span>{addingExp ? 'Saving...' : 'Add Experience'}</span>
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {activeTab === 'security' && (
        <div className={styles.card}>
          <div className={styles.cardHeader}>
            <h3>
              <Lock size={16} style={{ marginRight: 6, verticalAlign: 'middle' }} />
              Change Password
            </h3>
          </div>
          <form className={styles.sectionStack} onSubmit={handlePasswordSubmit}>
            <div className={styles.grid}>
              <div className={styles.field}>
                <label htmlFor="old-password">Current Password</label>
                <input
                  id="old-password"
                  type="password"
                  value={passwordForm.old_password}
                  onChange={(e) => setPasswordForm((p) => ({ ...p, old_password: e.target.value }))}
                />
              </div>
              <div className={styles.field}>
                <label htmlFor="new-password">New Password</label>
                <input
                  id="new-password"
                  type="password"
                  value={passwordForm.new_password}
                  placeholder="Minimum 8 characters"
                  onChange={(e) => setPasswordForm((p) => ({ ...p, new_password: e.target.value }))}
                />
              </div>
              <div className={styles.field}>
                <label htmlFor="confirm-password">Confirm New Password</label>
                <input
                  id="confirm-password"
                  type="password"
                  value={passwordForm.confirm_password}
                  onChange={(e) =>
                    setPasswordForm((p) => ({ ...p, confirm_password: e.target.value }))
                  }
                />
              </div>
            </div>
            {passwordError && <p className={styles.errorText}>{passwordError}</p>}
            <div className={styles.actions}>
              <Button type="submit" variant="primary" disabled={updatePasswordMutation.isPending}>
                {updatePasswordMutation.isPending ? 'Updating...' : 'Update Password'}
              </Button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default MyProfilePage;
