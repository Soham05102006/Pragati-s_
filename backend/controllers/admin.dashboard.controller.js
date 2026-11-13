import {
    getStats,
    getFunnel,
    getCompanyStats,
    getCollegePerformance,
    getActivityFeed,
    getExtendedAnalytics,
} from '../services/admin.dashboard.service.js';

const getDashboardStats = async(req,res)=>{
    try{
        res.status(200).json(await getStats());
    }
    catch(err){
        console.log(err.message);
        res.status(500).json({error:`Failed to fetch Dashboard Stats`});
    }
};

const getDashboardFunnel = async(req,res)=>{
    try{
        res.status(200).json({funnel: await getFunnel()});
    }
    catch(err){
        res.status(500).json({error:`Failed to fetch Dashboard Funnel`});
    }
};

const getDashboardCompanyStats = async(req,res)=>{
    try{
        res.status(200).json({companies: await getCompanyStats()});
    }
    catch(err){
        res.status(500).json({error:`Failed to fetch Dashboard Company Stats`});
    }
};

const getDashboardCollegePerformance = async(req,res)=>{
    try{
        res.status(200).json({colleges: await getCollegePerformance()});
    }
    catch(err){
        res.status(500).json({error:`Failed to fetch Dashboard College Performance`});
    }
};

const getDashboardActivityFeed = async(req,res)=>{
    try{
        res.status(200).json({activities: await getActivityFeed()});
    }
    catch(err){
        res.status(500).json({error:`Failed to fetch Dashboard Activity Feed`});
    }
};

const getDashboardExtendedAnalytics = async(req,res)=>{
    try{
        const range = req.query.range || 'all';
        const analytics = await getExtendedAnalytics(range);
        res.status(200).json(analytics);
    }
    catch(err){
        console.error("Analytics Error:", err);
        res.status(500).json({error:`Failed to fetch Extended Analytics`});
    }
};

export {
  getDashboardStats,
  getDashboardFunnel,
  getDashboardCompanyStats,
  getDashboardCollegePerformance,
  getDashboardActivityFeed,
  getDashboardExtendedAnalytics,
};
