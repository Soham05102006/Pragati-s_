
import React, { useEffect, useState } from "react";
import {
  useOutletContext,
  useNavigate,
  Link,
} from "react-router-dom";

import {
  addProfile,
  getProfile,
  updateProfile,
} from "../../services/collegeService";

import toast from "react-hot-toast";

import {
  Share2,
  Building2,
  UserRound,
  Globe,
  Save,
  Loader2,
} from "lucide-react";

import {
  FaFacebook,
  FaLinkedin,
  FaTwitter,
  FaInstagram,
} from "react-icons/fa";

const OrganizationProfile = () => {
  const { darkMode } = useOutletContext() || {};
  const navigate = useNavigate();

  const [loading, setLoading] = useState(false);
  const [profile, setProfile] = useState(null);

  useEffect(() => {
    fetchProfile();
  }, []);

  // Fetch existing college profile
  const fetchProfile = async () => {
    try {
      const result = await getProfile();

      if (result?.success) {
        setProfile(result.data);
      }
    } catch (error) {
      console.error("Profile fetch error:", error);
      toast.error("Unable to load profile.");
    }
  };

  // Submit profile
  const handleSubmit = async (e) => {
    e.preventDefault();

    const formData = new FormData(e.target);

    const facebook = (formData.get("facebook") || "").trim();
    const linkedin = (formData.get("linkedin") || "").trim();
    const twitter = (formData.get("twitter") || "").trim();
    const instagram = (formData.get("instagram") || "").trim();

    const social_links = {
      facebook: facebook.replace(/^https?:\/\//, ""),
      linkedin: linkedin.replace(/^https?:\/\//, ""),
      twitter: twitter.replace(/^https?:\/\//, ""),
      instagram: instagram.replace(/^https?:\/\//, ""),
    };

    const data = {
      name: formData.get("name"),
      email: formData.get("email"),
      phone: formData.get("phone"),
      profile_code: formData.get("profileCode"),

      established: formData.get("established")
        ? parseInt(formData.get("established"), 10) || null
        : null,

      category: formData.get("category"),
      contact_person: formData.get("contactPerson"),
      designation: formData.get("designation"),
      address: formData.get("address"),
      contact_lead: formData.get("contactLead"),
      website: formData.get("website"),

      learners_guided: formData.get("learners_guided")
        ? parseInt(formData.get("learners_guided"), 10) || null
        : null,

      about: formData.get("about"),
      social_links,
    };

    // Validate organization name
    const trimmedName = (data.name || "").trim();

    if (!trimmedName || trimmedName.length < 2) {
      toast.error(
        "Organization name is required and must be at least 2 characters."
      );
      return;
    }

    data.name = trimmedName;

    // Validate phone number
    const trimmedPhone = (data.phone || "").trim();

    if (
      trimmedPhone &&
      !/^\+?[0-9\-\s()]{10,15}$/.test(trimmedPhone)
    ) {
      toast.error("Please enter a valid phone number.");
      return;
    }

    data.phone = trimmedPhone;

    try {
      setLoading(true);

      const response = profile
        ? await updateProfile(data)
        : await addProfile(data);

      if (response?.success) {
        toast.success(
          response.message ||
            (profile
              ? "Profile updated successfully"
              : "Profile created successfully")
        );

        await fetchProfile();

        navigate("/college/profile");
      } else {
        toast.error(response?.message || "Failed to save profile.");
      }
    } catch (error) {
      console.error("Save Profile Error:", error);

      toast.error(
        error.response?.data?.message ||
          "Something went wrong. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  // Input styling
  const inputClass = `
    w-full min-w-0 border rounded-xl p-3.5 text-sm
    outline-none transition-all duration-300
    focus:ring-2 focus:ring-[#0047FF]/30
    focus:border-[#0047FF]
    ${
      darkMode
        ? "bg-[#111318] border-[#30343D] text-white placeholder-gray-500"
        : "bg-white border-gray-200 text-[#111318] placeholder-gray-400"
    }
  `;

  // Website input text color
  const websiteInputClass = `
    ${inputClass}
    !text-[#0047FF]
    focus:!text-[#0047FF]
  `;

  // Label styling
  const labelClass = `
    block text-sm font-semibold mb-2
    ${darkMode ? "text-gray-300" : "text-gray-700"}
  `;

  // Section styling
  const sectionClass = `
    w-full min-w-0 rounded-2xl p-5 md:p-6
    border transition-all duration-300
    ${
      darkMode
        ? "bg-[#101216] border-[#292D36]"
        : "bg-white border-gray-200 shadow-sm"
    }
  `;

  // Black and electric cobalt blue heading icons
  const headingIconClass = `
    w-11 h-11 flex-shrink-0
    flex items-center justify-center
    rounded-xl
    bg-[#0047FF]/10
    border border-[#0047FF]/30
    text-[#0047FF]
    shadow-[0_0_14px_rgba(0,71,255,0.15)]
    transition-all duration-300
    hover:bg-[#0047FF]
    hover:text-white
    hover:shadow-[0_0_18px_rgba(0,71,255,0.4)]
  `;

  // Social icons
  const socialIconClass = `
    absolute left-3.5 top-1/2
    -translate-y-1/2
    text-[#0047FF]
    bg-[#0047FF]/10
    p-1.5 rounded-lg
  `;

  // Reusable section heading
  const renderSectionHeading = (Icon, title) => (
    <div className="flex items-center gap-3 mb-6">
      <div className={headingIconClass}>
        <Icon size={21} strokeWidth={2.2} />
      </div>

      <h2
        className={`text-lg font-bold ${
          darkMode ? "text-white" : "text-[#111318]"
        }`}
      >
        {title}
      </h2>
    </div>
  );

  return (
    <div className="w-full min-w-0 overflow-x-hidden">

      {/* Page Header */}
      {profile && (
        <div className="w-full px-4 md:px-6 pt-4 mb-2">
          <div className="max-w-6xl mx-auto">

            <h1
              className={`text-2xl font-bold ${
                darkMode ? "text-white" : "text-[#111318]"
              }`}
            >
              College Profile
            </h1>

            {/* Clickable Breadcrumb */}
            <div
              className={`text-xs mt-1 ${
                darkMode ? "text-gray-400" : "text-gray-500"
              }`}
            >
              <Link
                to="/college/dashboard"
                className="
                  font-medium
                  text-[#0047FF]
                  hover:text-[#0038CC]
                  hover:underline
                  transition-colors duration-200
                "
              >
                Dashboard
              </Link>

              <span className="mx-2">›</span>

              <span>Profile</span>

              <span className="mx-2">›</span>

              <span>Update</span>
            </div>

          </div>
        </div>
      )}

      {/* Main Form Container */}
      <div className="w-full max-w-6xl mx-auto px-4 md:px-6 py-5 min-w-0">

        <form
          id="organizationForm"
          onSubmit={handleSubmit}
          className="w-full min-w-0 space-y-6"
        >

          {/* Organization Profile */}
          <div className={sectionClass}>

            {renderSectionHeading(
              Building2,
              "Organization Profile"
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

              <div>
                <label className={labelClass}>
                  Organization Name
                </label>

                <input
                  type="text"
                  name="name"
                  defaultValue={profile?.name || ""}
                  required
                  className={inputClass}
                  placeholder="Enter organization name"
                />
              </div>

              <div>
                <label className={labelClass}>
                  Profile Code
                </label>

                <input
                  type="text"
                  name="profileCode"
                  defaultValue={profile?.profile_code || ""}
                  className={inputClass}
                  placeholder="UTS2021"
                />
              </div>

              <div>
                <label className={labelClass}>
                  Established Year
                </label>

                <input
                  type="number"
                  name="established"
                  defaultValue={profile?.established || ""}
                  className={inputClass}
                  placeholder="2021"
                />
              </div>

              <div>
                <label className={labelClass}>
                  Category
                </label>

                <input
                  type="text"
                  name="category"
                  defaultValue={profile?.category || ""}
                  className={inputClass}
                  placeholder="EdTech Organization"
                />
              </div>

            </div>
          </div>

          {/* Contact Person */}
          <div className={sectionClass}>

            {renderSectionHeading(
              UserRound,
              "Contact Person"
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

              <div>
                <label className={labelClass}>
                  Contact Person Name
                </label>

                <input
                  type="text"
                  name="contactPerson"
                  defaultValue={profile?.contact_person || ""}
                  className={inputClass}
                  placeholder="Enter contact person name"
                />
              </div>

              <div>
                <label className={labelClass}>
                  Designation
                </label>

                <input
                  type="text"
                  name="designation"
                  defaultValue={profile?.designation || ""}
                  className={inputClass}
                  placeholder="Enter designation"
                />
              </div>

            </div>
          </div>

          {/* Organization Details */}
          <div className={sectionClass}>

            {renderSectionHeading(
              Globe,
              "Organization Details"
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

              <div>
                <label className={labelClass}>
                  Address
                </label>

                <input
                  type="text"
                  name="address"
                  defaultValue={profile?.address || ""}
                  className={inputClass}
                  placeholder="Enter organization address"
                />
              </div>

              <div>
                <label className={labelClass}>
                  Contact Lead
                </label>

                <input
                  type="text"
                  name="contactLead"
                  defaultValue={profile?.contact_lead || ""}
                  className={inputClass}
                  placeholder="Enter contact lead"
                />
              </div>

              <div>
                <label className={labelClass}>
                  Website
                </label>

                <input
                  type="url"
                  name="website"
                  defaultValue={profile?.website || ""}
                  className={websiteInputClass}
                  placeholder="https://example.com"
                />
              </div>

              <div>
                <label className={labelClass}>
                  Email
                </label>

                <input
                  type="email"
                  name="email"
                  defaultValue={profile?.email || ""}
                  className={inputClass}
                  placeholder="Enter email address"
                />
              </div>

              <div>
                <label className={labelClass}>
                  Phone
                </label>

                <input
                  type="tel"
                  name="phone"
                  defaultValue={profile?.phone || ""}
                  className={inputClass}
                  placeholder="Enter phone number"
                />
              </div>

              <div>
                <label className={labelClass}>
                  Learners Guided
                </label>

                <input
                  type="number"
                  name="learners_guided"
                  defaultValue={profile?.learners_guided || ""}
                  className={inputClass}
                  placeholder="Enter number of learners"
                />
              </div>

            </div>

            <div className="mt-6">

              <label className={labelClass}>
                About Organization
              </label>

              <textarea
                rows={5}
                name="about"
                defaultValue={profile?.about || ""}
                className={`${inputClass} resize-none`}
                placeholder="Write about your organization..."
              />

            </div>
          </div>

          {/* Social Links */}
          <div className={sectionClass}>

            {renderSectionHeading(
              Share2,
              "Social Links"
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

              {/* Facebook */}
              <div>
                <label className={labelClass}>
                  Facebook
                </label>

                <div className="relative">

                  <span className={socialIconClass}>
                    <FaFacebook size={17} />
                  </span>

                  <input
                    type="text"
                    name="facebook"
                    defaultValue={
                      profile?.socialLinks?.facebook ||
                      profile?.social_links?.facebook ||
                      ""
                    }
                    className={`${inputClass} pl-12`}
                    placeholder="facebook.com/your-college"
                  />

                </div>
              </div>

              {/* LinkedIn */}
              <div>
                <label className={labelClass}>
                  LinkedIn
                </label>

                <div className="relative">

                  <span className={socialIconClass}>
                    <FaLinkedin size={17} />
                  </span>

                  <input
                    type="text"
                    name="linkedin"
                    defaultValue={
                      profile?.socialLinks?.linkedin ||
                      profile?.social_links?.linkedin ||
                      ""
                    }
                    className={`${inputClass} pl-12`}
                    placeholder="linkedin.com/school/your-college"
                  />

                </div>
              </div>

              {/* Twitter */}
              <div>
                <label className={labelClass}>
                  Twitter / X
                </label>

                <div className="relative">

                  <span className={socialIconClass}>
                    <FaTwitter size={17} />
                  </span>

                  <input
                    type="text"
                    name="twitter"
                    defaultValue={
                      profile?.socialLinks?.twitter ||
                      profile?.social_links?.twitter ||
                      ""
                    }
                    className={`${inputClass} pl-12`}
                    placeholder="twitter.com/your-college"
                  />

                </div>
              </div>

              {/* Instagram */}
              <div>
                <label className={labelClass}>
                  Instagram
                </label>

                <div className="relative">

                  <span className={socialIconClass}>
                    <FaInstagram size={17} />
                  </span>

                  <input
                    type="text"
                    name="instagram"
                    defaultValue={
                      profile?.socialLinks?.instagram ||
                      profile?.social_links?.instagram ||
                      ""
                    }
                    className={`${inputClass} pl-12`}
                    placeholder="instagram.com/your-college"
                  />

                </div>
              </div>

            </div>
          </div>

          {/* Submit Button */}
          <div className="flex justify-end pb-4">

            <button
              type="submit"
              disabled={loading}
              className="
                group flex items-center justify-center gap-2
                px-7 py-3.5 rounded-xl
                font-semibold text-white
                bg-gradient-to-r from-[#0038CC] to-[#0047FF]
                hover:from-[#002DA8] hover:to-[#003BD9]
                shadow-[0_5px_20px_rgba(0,71,255,0.25)]
                hover:shadow-[0_5px_25px_rgba(0,71,255,0.45)]
                hover:-translate-y-0.5
                transition-all duration-300
                disabled:opacity-60
                disabled:cursor-not-allowed
                disabled:transform-none
              "
            >

              {loading ? (
                <>
                  <Loader2
                    size={18}
                    className="animate-spin"
                  />
                  Saving...
                </>
              ) : (
                <>
                  <Save
                    size={18}
                    className="transition-transform group-hover:scale-110"
                  />

                  {profile
                    ? "Update Profile"
                    : "Add Profile"}
                </>
              )}

            </button>

          </div>

        </form>
      </div>
    </div>
  );
};

export default OrganizationProfile;
