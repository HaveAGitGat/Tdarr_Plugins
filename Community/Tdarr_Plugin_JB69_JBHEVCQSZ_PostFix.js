/* eslint-disable */
//////////////////////////////////////////////////////////////////////////////////////////////////////
//
//  Author: JarBinks, Zachg99, Jeff47
//  Date: 04/11/2021
//
//  Changes:
//      v2.3 (12/28/2026)
//          Chapter_Mode is keep_any by default, existing chapters are always kept
//          If the chapters can not be read they are left alone instead of replaced
//          File names with special characters work, mkvpropedit no longer runs through a shell
//          Statistics written by newer mkvtoolnix versions are recognized, mkvpropedit only runs if there is something to do
//          Errors from mkvpropedit are shown in the log
//      v2.2
//          Added Chapter_Mode, before this chapters were always replaced
//      v2.1
//          The first audio track is only marked as English if it has no language, before this it always was
//
//  This is my attempt to create an all in one routine that will maintain my library in optimal format !!!!FOR MY REQUIREMENTS!!!!
//      Chances are very good you will need to make some changes to this routine and it's partner in order to make it work for you
//      Chances are also very good you will need to run linux commands and learn about ffmpeg, vaapi, Tdarr and this script
//
//  With that out of the way...Tdarr is awesome because it allowed me to create data driven code that makes my library the best it could be.
//      Thanks to everyone involved. Especially HaveAGitGat and Migz whos existing code and assistance were invaluable
//
//  My belief is that given enough information about the video file an optimal configuration can be determined specific to that file
//      This is based on what my goals are and uses external programs to gather as much useful information as possible to make decisions
//      There is a lot that goes into the gather and analysis part because:
//          It is the basis of the decisions and "garbage in, garbage out"
//          The video files are far from perfect when we get them and we need to make sure we learn as much as possible
//
//  The script adds metatags to the media files to control processing, or better yet not doing extra processing on the same file
//      This is especially useful when resetting Tdarr because each file gets touched again, so this expedites a full library scan
//      Tdarr does not seem to handle when a plugin code takes a while to run so all effort has been made minimize time within the plugin code
//          This is especially noticeable on a library reset and these scripts because of the extra time spent analyzing the media files
//
//  Video:  (Only one video stream is used!!)
//      The script computes a desired bitrate based on the following equation
//      (videoheight * videowidth * videoFPS) * targetcodeccompression//
//      The first 3 give a raw number of bits that the stream requires, however with encoding there is a certain amount of acceptable loss, this is targetcodeccompression
//      This number is pretty low for hevc. I have found 0.055 to be about the norm.
//      This means that for hevc only 5.5% of the raw bitrate is necessary to produce some decent results and actually I have used, and seen, as low as 3.5%
//
//      If the source video is less than this rate the script will either:
//          Copy the existing stream, if the codec is hevc
//          Transcode the stream to hevc using 80% of the original streams bitrate
//              It could probably be less but if the source is of low bitrate we don’t want to compromise too much on the transcode
//
//      If the source media bitrate is close to the target bitrate and the codec is hevc, it will copy instead of transcode to preserve quality
//
//      The script will do an on chip transcode, meaning the decode and encode is all done on chip, except for mpeg4 and 10 bit h264 which must be decoded on the CPU
//
//      The frame rate is kept unless it is above a limit, see the first routine
//
//  Audio:  (Multiple audio streams can be kept, see the first routine)
//      This routine only marks the first audio track as English if it has no language at all
//
//      The audio bit rate is set to a threshold, currently 64K, * number channels in AAC.  This seems to give decent results
//
//      If the source audio is less than this rate the script will either:
//          Copy the existing stream, if the codec is aac
//          Transcode the stream to aac using 100% of the original streams bitrate
//              It could probably be less but if the source is of low bitrate but, we don’t want to compromise too much on the transcode
//
//  Subtitles:
//      All are copied (They usually take up little space so I keep them)
//      Any that are in mov_text or webvtt will be converted to srt
//      Any that ffmpeg can not read are skipped
//
//  Chapters:
//      Chapter_Mode decides what happens to existing chapters, by default all of them are kept
//          keep_any: keep them whatever they look like
//          smart: keep them unless they look broken or incomplete
//          always_generic: always replace them
//      Chapters at set intervals are added to any file that has none
//
//  Metadata:
//      Global metadata is cleared, I.E. title
//      Stream specific metadata is copied
//
//  Some requirements: (You should really really really really read this!!!)
//!!!!! Docker on linux !!!!!
//      Intel QSV compatible processor, I run it on an i5-9400 and I know earlier models have no HEVC capability or produce lessor results
//
//  First off the Matching pair:
//      Tdarr_Plugin_JB69_JBHEVCQSV_MinimalFile (JB - QSV(vaapi), H265, AAC, MKV, bitrate optimized)
//      Tdarr_Plugin_JB69_JBHEVCQSZ_PostFix (JB - MKV Stats, Chapters, Audio Language)
//
//  The order I run them in:
//      Tdarr_Plugin_lmg1_Reorder_Streams  //I am not sure this is necessary but I have not tested it but it seems like a good idea
//      Tdarr_Plugin_JB69_JBHEVCQSV_MinimalFile (JB - H265, AAC, MKV, bitrate optimized)
//      Tdarr_Plugin_JB69_JBHEVCQSZ_PostFix (JB - MKV Stats, Chapters, Audio Language)
//
//  I am running the docker image provided for Tdarr
//
//  Here is my docker config (I am running compose so yours might be a little different)
//    tdarr_server:
//      container_name: tdarr_server
//      image: haveagitgat/tdarr:latest
//      privileged: true
//      restart: unless-stopped
//      environment:
//        - PUID=${PUID} # default user id, defined in .env
//        - PGID=${PGID} # default group id, defined in .env
//        - TZ=${TZ} # timezone, defined in .env
//        - serverIP=tdarr_server #using internal docker networking. This should at least work when the nodes are on the same docker compose as the server
//        - serverPort=8266
//        - webUIPort=8265
//      volumes:
//        - ${ROOT}/tdarr/server:/app/server/Tdarr # Tdarr server files
//        - ${ROOT}/tdarr/configs:/app/configs # config files - can be same as NODE (unless separate server)
//        - ${ROOT}/tdarr/logs:/app/logs # Tdarr log files
//        - ${ROOT}/tdarr/cache:/temp # Cache folder, Should be same path mapped on NODE
//        - ${ROOT}/tdarr/testmedia:/home/Tdarr/testmedia # Should be same path mapped on NODE if using a test folder
//        - ${ROOT}/tdarr/scripts:/home/Tdarr/scripts # my random way of saving script files
//        - /volume1/video:/media # video library Should be same path mapped on NODE
//      ports:
//        - 8265:8265 #Exposed to access webui externally
//        - 8266:8266 #Exposed to allow external nodes to reach the server
//      logging:
//        options:
//          max-size: "2m"
//          max-file: "3"
//
//    tdarr_node:
//      container_name: tdarr_node
//      image: haveagitgat/tdarr_node:latest
//      privileged: true
//      restart: unless-stopped
//      devices:
//        - /dev/dri:/dev/dri
//      environment:
//        - PUID=${PUID} # default user id, defined in .env
//        - PGID=${PGID} # default group id, defined in .env
//        - TZ=${TZ} # timezone, defined in .env
//        - serverIP=192.168.x.x #container name of the server, should be modified if server is on another machine
//        - serverPort=8266
//        - nodeID=TDARRNODE_2
//        - nodeIP=192.168.x.x #container name of the node
//        - nodePort=9267 #not exposed via a "ports: " setting as the server/node communication is done on the internal docker network and can communicate on all ports
//      volumes:
//        - ${ROOT}/tdarr/configs:/app/configs # config files - can be same as server (unless separate server)
//        - ${ROOT}/tdarr/logs:/app/logs # config files - can be same as server (unless separate server)
//        - ${ROOT}/tdarr/testmedia:/home/Tdarr/testmedia # Should be same path mapped on server if using a test folder
//        - ${ROOT}/tdarr/scripts:/home/Tdarr/scripts # my random way of saving script files
//        - ${ROOT}/tdarr/cache:/temp # Cache folder, Should be same path mapped on server
//        - /mnt/video:/media # video library Should be same path mapped on server
//      ports:
//        - 9267:9267
//      logging:
//        options:
//          max-size: "2m"
//          max-file: "3"
//
//////////////////////////////////////////////////////////////////////////////////////////////////////

// tdarrSkipTest
const details = () => {
    return {
        id: "Tdarr_Plugin_JB69_JBHEVCQSZ_PostFix",
        Stage: "Pre-processing",
        Name: "JB - MKV Stats, Chapters, Audio Language",
        Type: "Video",
        Operation: "Transcode",
        Description: "***You should not use this*** until you read the comments at the top of the code and understand how it works **this does alot** and is 2 of 2 routines you should to run **Part 2** \n",
        Version: "2.3",
        Tags: "post-processing,ffmpeg,video",
        Inputs: [{
            name: "Chapter_Mode",
            type: "string",
            defaultValue: "keep_any",
            inputUI: { type: "dropdown", options: ["keep_any", "smart", "always_generic"] },
            tooltip: "smart: keep existing chapters unless they look broken or incomplete, then replace with generic ones.\\n"
                + "always_generic: replace any chapters with a marker every 10 minutes (the original behaviour).\\n"
                + "keep_any: keep whatever chapters the file has, only add generic ones when there are none."
        }]
    }
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
const plugin = (file, librarySettings, inputs, otherArguments) => {

    const lib = require('../methods/lib')();
    // eslint-disable-next-line @typescript-eslint/no-unused-vars,no-param-reassign
    inputs = lib.loadDefaultValues(inputs, details);

    var response = {
        processFile: false,
        preset: "",
        container: ".mkv",
        handBrakeMode: false,
        FFmpegMode: true,
        reQueueAfter: false,
        infoLog: ""
    }

    var currentfilename = file._id; //.replace(/'/g, "'\"'\"'");

    var intStatsDays = 45;
    var bolHasChapters = false;
    var bolAudioIsEng = false; // v2.1: now means "first audio track has a language tag"
    var bolStatsAreCurrent = false;

    //Since this uses mkvpropedit, we need to check the file is an mkv before proceeding
    if (file._id.substr(file._id.length - 3) != "mkv") {
        response.infoLog += "Not an MKV file.\n";
        return response;
    }

    //////////////////////////////////////////////////////////////////////////////////////////////////////
    //response.infoLog += "Getting Media Info.\n";
    //var objMedInfo = "";
    //objMedInfo = JSON.parse(require("child_process").execSync('mediainfo "' + currentfilename + '" --output=JSON').toString());
    //////////////////////////////////////////////////////////////////////////////////////////////////////
    if (file.mediaInfo.track[0].extra == undefined || file.mediaInfo.track[0].extra.JBDONEVERSION == undefined || file.mediaInfo.track[0].extra.JBDONEVERSION != "1") {
        response.infoLog += "File not processed by first routine! \n";
        return response;
    }

    //Run ffprobe with full info and load the results it into an object
    //////////////////////////////////////////////////////////////////////////////////////////////////////
    //response.infoLog += "Getting FFProbe Info.\n";
    //var objFFProbeInfo = "";
    //objFFProbeInfo = JSON.parse(require("child_process").execSync('ffprobe -v error -print_format json -show_format -show_streams -show_chapters "' + currentfilename + '"').toString());
    //////////////////////////////////////////////////////////////////////////////////////////////////////

    var datStats = Date.parse(new Date(70, 1).toISOString())
    var videoTags = file.ffProbeData.streams[0].tags || {};
    var statsDate = videoTags["_STATISTICS_WRITING_DATE_UTC-eng"] || videoTags["_STATISTICS_WRITING_DATE_UTC"];
    if (statsDate != undefined) {
        datStats = Date.parse(statsDate + " GMT");
    }

	//Not processing chapters for now
    //if (objFFProbeInfo.chapters.length != 0) {
    //    bolHasChapters = true
    //} else {
    //    response.infoLog += "No Chapters! \n"
    //}

    // v2.2: chapter handling is a setting. Chapters are read straight from the file with ffprobe,
    // because Tdarr's own scan data usually has no chapter info. Falls back to Tdarr data if that fails.
    var chapterMode = (inputs != undefined && inputs.Chapter_Mode != undefined && inputs.Chapter_Mode != "")
        ? String(inputs.Chapter_Mode) : "keep_any";
    var fileDuration = parseFloat(file.ffProbeData.format != undefined ? file.ffProbeData.format.duration : NaN);
    if (!(fileDuration > 0)) fileDuration = parseFloat(file.meta != undefined ? file.meta.Duration : NaN);
    var bolProbeFailed = false;
    var chapters = null; // [{start: seconds, title: ""}]
    try {
        var chJson = JSON.parse(require("child_process").execFileSync("ffprobe",
            ["-v", "error", "-print_format", "json", "-show_chapters", currentfilename], { timeout: 60000 }).toString());
        chapters = (chJson.chapters || []).map(function (c) {
            return { start: parseFloat(c.start_time), title: (c.tags != undefined && c.tags.title != undefined) ? String(c.tags.title) : "" };
        });
    } catch (err) {
        bolProbeFailed = true;
        response.infoLog += "ffprobe chapter read failed, using Tdarr scan data \n";
    }
    if (chapters == null) {
        chapters = [];
        if (file.ffProbeData.chapters != undefined) {
            chapters = file.ffProbeData.chapters.map(function (c) {
                return { start: parseFloat(c.start_time), title: (c.tags != undefined && c.tags.title != undefined) ? String(c.tags.title) : "" };
            });
        } else {
            var menuTrack = (file.mediaInfo != undefined && file.mediaInfo.track != undefined)
                ? file.mediaInfo.track.find(function (t) { return t["@type"] == "Menu"; }) : undefined;
            if (menuTrack != undefined) {
                var menuSrc = (menuTrack.extra != undefined) ? menuTrack.extra : menuTrack;
                Object.keys(menuSrc).forEach(function (k) {
                    var m = /^_(\d\d)_(\d\d)_(\d\d)_(\d\d\d)$/.exec(k);
                    if (m) chapters.push({ start: m[1] * 3600 + m[2] * 60 + m[3] * 1 + m[4] / 1000, title: String(menuSrc[k]) });
                });
            }
        }
    }
    // v2.3: ffprobe failed and there is nothing in the scan data either, ask mkvmerge (comes with mkvpropedit)
    // before assuming there are none. When in doubt leave the chapters alone
    var bolChaptersUnknown = false;
    if (bolProbeFailed && chapters.length == 0) {
        try {
            var mkvInfo = JSON.parse(require("child_process").execFileSync("mkvmerge", ["-J", currentfilename],
                { maxBuffer: 64 * 1024 * 1024 }).toString());
            bolChaptersUnknown = (mkvInfo.chapters || []).some(function (c) { return c.num_entries > 0; });
        } catch (err) {
            bolChaptersUnknown = true;
        }
    }
    chapters.forEach(function (c) { c.title = c.title.replace(/^[a-z]{2,3}:/i, "").trim(); });

    // Decide whether the existing chapters "seem correct". Any reason found = replace with generic.
    var chapterProblems = [];
    var bolChaptersAreOurs = chapters.length > 0
        && chapters.every(function (c) { return /^CHAPTER \d+$/.test(c.title); });
    if (chapters.length == 0) {
        chapterProblems.push("no chapters");
    } else if (!bolChaptersAreOurs) {
        var starts = chapters.map(function (c) { return c.start; });
        if (chapters.length < 2) chapterProblems.push("only 1 chapter");
        if (starts.some(function (t) { return isNaN(t) || t < 0; })) chapterProblems.push("negative or bad start time");
        for (var ci = 1; ci < starts.length; ci++) {
            if (!(starts[ci] > starts[ci - 1])) { chapterProblems.push("duplicate or out of order start times"); break; }
        }
        if (fileDuration > 0) {
            if (starts[starts.length - 1] > fileDuration) chapterProblems.push("chapter starts after the end of the video");
            // Biggest stretch with no chapter, including last chapter to the end (the "2 chapters then nothing" case)
            var maxGap = 0;
            var pts = starts.concat([fileDuration]);
            for (var gi = 1; gi < pts.length; gi++) maxGap = Math.max(maxGap, pts[gi] - pts[gi - 1]);
            maxGap = Math.max(maxGap, starts[0]); // long stretch before the first chapter
            // Limit: 30 minutes, or a quarter of the runtime for very long films (45 min for a 3 hour film)
            var gapLimit = Math.max(1800, fileDuration * 0.25);
            if (fileDuration > 1200 && maxGap > gapLimit) {
                chapterProblems.push("a " + Math.round(maxGap / 60) + " minute stretch with no chapters");
            }
            // Far too dense to be useful, I.E. a marker at every scene cut or ad break
            if (chapters.length >= 10 && (fileDuration / chapters.length) < 60) {
                chapterProblems.push("average chapter shorter than a minute");
            }
        }
    }

    if (bolChaptersUnknown) {
        bolHasChapters = true;
        response.infoLog += "Could not read the chapters, leaving them alone \n";
    } else if (bolChaptersAreOurs) {
        bolHasChapters = true; // already has our generic set, nothing to do
    } else if (chapters.length == 0) {
        response.infoLog += "No Chapters! \n";
    } else if (chapterMode == "keep_any") {
        bolHasChapters = true;
    } else if (chapterMode == "smart" && chapterProblems.length == 0) {
        bolHasChapters = true;
        response.infoLog += "Existing " + chapters.length + " chapters look ok, keeping them \n";
    } else {
        response.infoLog += "Chapters will be replaced with generic ones (" + chapterMode
            + (chapterProblems.length > 0 ? ": " + chapterProblems.join(", ") : "") + ") \n";
    }

    // v2.1: only label the first audio track English when it has NO language tag.
    // Before this every file got track a1 set to English, so a kept Spanish/Japanese/etc.
    // original track was mislabelled English in Plex.
    var firstAudio = file.ffProbeData.streams.find(function (st) { return st.codec_type == "audio"; });
    var firstAudioLang = (firstAudio != undefined && firstAudio.tags != undefined && firstAudio.tags.language != undefined)
        ? String(firstAudio.tags.language).toLowerCase() : "";
    if (firstAudioLang != "" && firstAudioLang != "und") {
        bolAudioIsEng = true;
    } else {
        response.infoLog += "Audio has no language tag, will mark as English! \n";
    }

    if (file.mediaInfo.track[0].extra.JBDONEDATE != undefined) {
        var JBDate = Date.parse(file.mediaInfo.track[0].extra.JBDONEDATE);
    
        response.infoLog += "JBDate:" + JBDate + ", StatsDate:" + datStats + "\n";
        if (datStats >= JBDate) {
            bolStatsAreCurrent = true;
        }
    } else {
        var statsThres = Date.parse(new Date(new Date().setDate(new Date().getDate()- intStatsDays)).toISOString());

        response.infoLog += "StatsThres: " + statsThres + ", StatsDate: " + datStats + "\n";
        if (datStats >= statsThres) {
            bolStatsAreCurrent = true;
        }
    }

    if (!bolStatsAreCurrent) {
        response.infoLog += "Stats need to be updated! \n";
    }

    if (bolAudioIsEng && bolHasChapters && bolStatsAreCurrent) {
        return response;
    }

    //response.infoLog += "FIDB: " + JSON.stringify(file) + "\n";
    //return response;

    var boldoChapters = false;
    var chapterlengthlong = 600;
    var strChapterFile;
    var strChapterFileLoc;

    //If no chapters then we want to add
    if (!bolHasChapters) {
        response.infoLog += "Building Chapter file.\n";

        boldoChapters = true;
        strChapterFile = "";
        var intChapNum = 0;
        var strChapNum = "";

        for (var i = 0; i < fileDuration; i += chapterlengthlong) {
            intChapNum += 1;
            strChapNum = String(intChapNum).padStart(2, '0');

            var timeString = new Date(i * 1000).toISOString().substr(11, 12);

            strChapterFile += "CHAPTER" + strChapNum + "=" + timeString + "\n";
            strChapterFile += "CHAPTER" + strChapNum + "NAME=CHAPTER " + intChapNum + "\n";
        }

        //We should add a chapter 1 sec before the end
        intChapNum += 1;
        strChapNum = String(intChapNum).padStart(2, "0");

        var timeString = new Date((Math.floor(fileDuration) - 1) * 1000).toISOString().substr(11, 12);

        strChapterFile += "CHAPTER" + strChapNum + "=" + timeString + "\n";
        strChapterFile += "CHAPTER" + strChapNum + "NAME=CHAPTER " + intChapNum + "\n";

        strChapterFileLoc = librarySettings.cache + "/" + require("crypto").createHash("md5").update(file._id).digest("hex") + ".txt";

        require('fs').writeFileSync(strChapterFileLoc, strChapterFile);
    }

    var arrArgs = [currentfilename];
    if (!bolStatsAreCurrent) {
        arrArgs.push("--add-track-statistics-tags");
    }
    if (!bolAudioIsEng) {
        arrArgs.push("--edit", "track:a1", "--set", "language=en");
    }
    if (boldoChapters) {
        arrArgs.push("--chapters", strChapterFileLoc);
    }

    response.infoLog += "Ready to run\n";
    response.infoLog += "mkvpropedit " + arrArgs.join(" ") + "\n";

    //No shell involved so any character in the file name is fine
    try {
        require("child_process").execFileSync("mkvpropedit", arrArgs);
    } catch(err) {
        response.infoLog += (err.status === 1 ? "mkvpropedit finished with warnings: " : "mkvpropedit failed: ") + err.message + "\n" + (err.stdout || "") + "\n";
    }

    if (boldoChapters) {
        require("fs").unlinkSync(strChapterFileLoc);
    }

    return response;
}

module.exports.details = details;
module.exports.plugin = plugin;
