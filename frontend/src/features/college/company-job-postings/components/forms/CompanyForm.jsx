import { useEffect, useReducer, useState } from "react";
import { Building2, MapPin, IndianRupee, Mail, Plus } from "lucide-react";
import { validateCompany } from "../../validations/companyJobPostingValidation";


const getInitialFormData = (company) => ({
  name: company?.name || "",
  location: company?.location || "",
  package: company?.package || "",
  email: company?.email || "",
});

const formReducer = (state, action) => {

  switch (action.type) {

    case "reset":
      return action.payload;


    case "change":
      return {
        ...state,
        [action.name]: action.value,
      };


    default:
      return state;
  }

};



const CompanyForm = ({
  onSubmit,
  editingCompany,
  companies = [],
  darkMode,
}) => {


  const [formData, dispatch] = useReducer(
    formReducer,
    editingCompany,
    getInitialFormData
  );


  const [errors, setErrors] = useState({
    name: "",
    location: "",
    package: "",
    email: "",
  });


  const [isSubmitting, setIsSubmitting] = useState(false);



  useEffect(() => {


    dispatch({

      type: "reset",

      payload: getInitialFormData(editingCompany)

    });


    setErrors({
      name: "",
      location: "",
      package: "",
      email: "",
    });


  }, [editingCompany]);





  const handleChange = (e) => {


    dispatch({

      type: "change",

      name: e.target.name,

      value: e.target.value,

    });



    setErrors((prev) => ({

      ...prev,

      [e.target.name]: "",

    }));

  };






  const handleSubmit = async (e) => {


    e.preventDefault();


    if (isSubmitting) return;



    console.log("Form Data:", formData);



    const validationErrors = validateCompany(

      formData,

      companies,

      editingCompany?.id

    );



    console.log(
      "Validation Errors:",
      validationErrors
    );



    setErrors(validationErrors);

    if (Object.keys(validationErrors).length > 0) {
      return;
    }

    if (!formData.email || !formData.email.trim()) {
      setErrors((prev) => ({ ...prev, email: "Company email is required" }));
      return;
    }
    if (!/\S+@\S+\.\S+/.test(formData.email.trim())) {
      setErrors((prev) => ({ ...prev, email: "Please enter a valid email address" }));
      return;
    }



    try {


      setIsSubmitting(true);


      const success = await onSubmit(formData);
      if (success === false) return;

      dispatch({
        type: "reset",
        payload: getInitialFormData()
      });



    }
    catch (error) {

      console.error(error);

    }
    finally {

      setIsSubmitting(false);

    }


  };





  return (

    <div
      className={`w-full min-w-0 rounded-xl shadow-md p-4 sm:p-6 ${darkMode
          ? "bg-[#151d30] border border-slate-800"
          : "bg-white"
        }`}
    >


      <h2
        className={`text-xl font-bold mb-6 ${darkMode ? "text-white" : ""
          }`}
      >

        {
          editingCompany
            ?
            "Edit Company"
            :
            "Add Company"
        }

      </h2>



      <form
        onSubmit={handleSubmit}
        className="space-y-5"
      >



        {/* Company Name */}

        <div>

          <div className="relative">

            <Building2
              size={18}
              className="absolute left-3 top-3 text-slate-400"
            />


            <input

              type="text"

              name="name"

              placeholder="Company Name"

              value={formData.name}

              onChange={handleChange}

              className="w-full rounded-lg pl-10 py-3 border outline-none"

            />

          </div>


          {
            errors.name &&

            <p className="text-red-500 text-sm mt-1">

              {errors.name}

            </p>

          }

        </div>


        {/* Location */}

        <div>

          <div className="relative">

            <MapPin
              size={18}
              className="absolute left-3 top-3 text-slate-400"
            />


            <input

              type="text"

              name="location"

              placeholder="Location"

              value={formData.location}

              onChange={handleChange}

              className="w-full rounded-lg pl-10 py-3 border outline-none"

            />


          </div>


          {
            errors.location &&

            <p className="text-red-500 text-sm mt-1">

              {errors.location}

            </p>

          }

        </div>

        {/* Package */}

        <div>

          <div className="relative">

            <IndianRupee
              size={18}
              className="absolute left-3 top-3 text-slate-400"
            />


            <input
              type="text"
              name="package"
              placeholder="Package (Example: 8 LPA)"
              value={formData.package}
              onChange={handleChange}
              className="w-full rounded-lg pl-10 py-3 border outline-none"
            />


          </div>


          {
            errors.package &&
            <p className="text-red-500 text-sm mt-1">
              {errors.package}
            </p>
          }

        </div>

        {/* Email */}

        <div>

          <div className="relative">

            <Mail
              size={18}
              className="absolute left-3 top-3 text-slate-400"
            />

            <input
              type="email"
              name="email"
              placeholder="Company Contact Email"
              value={formData.email}
              onChange={handleChange}
              className="w-full rounded-lg pl-10 py-3 border outline-none"
            />

          </div>

          {
            errors.email &&
            <p className="text-red-500 text-sm mt-1">
              {errors.email}
            </p>
          }

        </div>




        {/* Button */}

        <button

          type="submit"

          disabled={isSubmitting}

          className={`w-full bg-gradient-to-r from-[#080D1B] to-[#2563EB] hover:from-[#050914] hover:to-[#1D4ED8] text-white py-3 rounded-lg flex justify-center items-center gap-2 transition-all ${isSubmitting
              ?
              "opacity-75 cursor-not-allowed"
              :
              ""
            }`}

        >


          {
            isSubmitting
              ?
              (editingCompany ? "Updating..." : "Adding...")
              :
              (
                <>
                  <Plus size={18} />

                  {
                    editingCompany
                      ?
                      "Update Company"
                      :
                      "Add Company"
                  }

                </>
              )

          }


        </button>




      </form>


    </div>

  );


};


export default CompanyForm;


